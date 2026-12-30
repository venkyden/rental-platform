"""Signing, completing and comparing inventories, on a real database."""
import asyncio
import hashlib
import uuid
from datetime import date, timedelta

from sqlalchemy import select

from app.core.timeutils import naive_utcnow
from app.models.inventory import Inventory
from app.models.notification import Notification
from tests_integration.conftest import auth
from tests_integration.test_inventories import (  # noqa: F401 (codes: fixture)
    TODAY, _add_photo, _completed, _fill, _filled, _finished, _pdf_text, _read, _save, _sign, _signed_lease, _start,
    codes)
from tests_integration.test_lease_file import files  # noqa: F401 (fixture)


async def test_both_sign_the_same_file_and_get_a_copy(client, files, codes):  # noqa: F811
    landlord, tenant, lease_id = await _signed_lease(client)
    key = await _start(client, landlord, lease_id)
    item = (await _read(client, landlord, key))["items"][0]["id"]
    assert (await _add_photo(client, landlord, key, item)).status_code == 201
    await _fill(client, tenant, key, remarks="Trace <au> mur")
    await _finished(client, tenant, key)
    text = await _pdf_text(client, landlord, key)
    for part in ("État des lieux d'entrée", landlord.full_name, tenant.full_name, "1 rue de Test, 44000 Nantes",
                 "3 quai de la Fosse", "123 m³", "Porte d'entrée", "Chambre 2", "Bon état", "Trace <au> mur",
                 "1. Entrée - Sol", "dans les 10 jours"):
        assert part in text, part
    r = await _save(client, landlord, key, _filled(await _read(client, landlord, key)))
    assert (r.status_code, r.json()["detail"]) == (409, "inventory_locked")
    assert (await _add_photo(client, landlord, key, item)).status_code == 409

    r = await _sign(client, tenant, key, codes)
    assert r.json()["status"] == "pending_landlord_sign" and r.json()["signed_parties"] == ["tenant"]
    assert codes[tenant.email][1] == ("home inventory", "état des lieux")
    r = await _sign(client, landlord, key, codes)
    assert r.json()["status"] == "completed", r.text
    text = await _pdf_text(client, tenant, key)
    assert "Le bailleur : " + landlord.full_name in text and "Le locataire : " + tenant.full_name in text
    original = await client.get(f"/inventory/{key}/document.pdf?original=true", headers=auth(tenant))
    fingerprint = hashlib.sha256(original.content).hexdigest()
    assert fingerprint in text.replace(" ", "")
    assert (await client.post(f"/inventory/{key}/reopen", headers=auth(landlord))).status_code == 409
    async with client._sessionmaker() as s:
        kinds = [n.title for n in await s.scalars(select(Notification).where(Notification.user_id == tenant.id))]
    assert kinds == ["L'état des lieux est signé"]


async def test_a_wrong_code_an_unread_file_or_an_unchecked_person_cannot_sign(client, files, codes):  # noqa: F811
    landlord, tenant, lease_id = await _signed_lease(client)
    key = await _start(client, landlord, lease_id)
    await _fill(client, landlord, key)
    await _finished(client, landlord, key)
    r = await client.post(f"/inventory/{key}/sign-code", headers=auth(tenant), json={"document_hash": "0" * 64})
    assert (r.status_code, r.json()["detail"]) == (409, "inventory_changed")
    pdf = (await client.get(f"/inventory/{key}/document.pdf", headers=auth(tenant))).content
    read = {"document_hash": hashlib.sha256(pdf).hexdigest()}
    await client.post(f"/inventory/{key}/sign-code", headers=auth(tenant), json=read)
    good = codes[tenant.email][0]
    bad = f"{(int(good) + 1) % 1_000_000:06d}"
    r = await client.post(f"/inventory/{key}/sign", headers=auth(tenant), json={**read, "code": good, "consent": False})
    assert r.json()["detail"] == "sign_consent_needed"
    # One person's code is not the other's.
    r = await client.post(f"/inventory/{key}/sign", headers=auth(landlord), json={**read, "code": good, "consent": True})
    assert r.json()["detail"] == "sign_code_expired"
    for _ in range(5):
        r = await client.post(f"/inventory/{key}/sign", headers=auth(tenant), json={**read, "code": bad, "consent": True})
        assert r.json()["detail"] == "sign_code_wrong"
    r = await client.post(f"/inventory/{key}/sign", headers=auth(tenant), json={**read, "code": good, "consent": True})
    assert r.json()["detail"] == "sign_code_expired"
    async with client._sessionmaker() as s:
        (await s.get(type(tenant), tenant.id)).identity_verified = False
        await s.commit()
    r = await client.post(f"/inventory/{key}/sign-code", headers=auth(tenant), json=read)
    assert (r.status_code, r.json()["detail"]) == (403, "inventory_identity_needed")


async def test_correcting_it_cancels_the_signature_given(client, files, codes):  # noqa: F811
    landlord, tenant, lease_id = await _signed_lease(client)
    key = await _start(client, landlord, lease_id)
    await _fill(client, landlord, key)
    await _finished(client, landlord, key)
    assert (await _sign(client, landlord, key, codes)).status_code == 200
    r = await client.post(f"/inventory/{key}/reopen", headers=auth(tenant))
    assert (r.json()["status"], r.json()["signed_parties"], r.json()["ready"]) == ("draft", [], False)
    assert files == {}
    await _fill(client, tenant, key, remarks="Une rayure")
    await _finished(client, tenant, key)
    assert "Une rayure" in await _pdf_text(client, landlord, key)


async def test_two_signatures_at_once_are_both_kept(client, files, codes):  # noqa: F811
    landlord, tenant, lease_id = await _signed_lease(client)
    key = await _start(client, landlord, lease_id)
    await _fill(client, landlord, key)
    await _finished(client, landlord, key)
    answers = await asyncio.gather(_sign(client, landlord, key, codes), _sign(client, tenant, key, codes))
    assert [r.status_code for r in answers] == [200, 200]
    report = await _read(client, tenant, key)
    assert report["status"] == "completed" and report["signed_parties"] == ["landlord", "tenant"]


async def test_moving_out_is_compared_with_moving_in(client, files, codes):  # noqa: F811
    landlord, tenant, lease_id = await _signed_lease(client)
    await _completed(client, landlord, tenant, lease_id, codes)
    key = await _start(client, tenant, lease_id, "move_out")
    report = await _read(client, tenant, key)
    assert report["details"]["entry_date"] == TODAY and report["entry_details"]["keys"][0]["count"] == 2
    assert report["items"][0]["entry"]["condition"] == "good" and report["items"][0]["condition"] is None
    r = await _save(client, tenant, key, {**_filled(report), "items": _filled(report)["items"][1:]})
    assert (r.status_code, r.json()["detail"]) == (409, "inventory_entry_line")
    await _fill(client, tenant, key, condition="damaged",
                meters=[{"kind": "cold_water", "number": "A1", "reading": "200 m³"}])
    r = await client.post(f"/inventory/{key}/finish", headers=auth(tenant))
    assert r.json()["detail"]["problems"] == ["tenant_new_address"]
    await _fill(client, tenant, key, condition="damaged", tenant_new_address="8 rue Neuve, 69001 Lyon",
                meters=[{"kind": "cold_water", "number": "A1", "reading": "200 m³"}])
    await _finished(client, tenant, key)
    text = await _pdf_text(client, landlord, key)
    for part in ("État des lieux de sortie", "8 rue Neuve", "À la sortie", "Dégradé ou hors service", "Bon état",
                 "123 m³", "200 m³"):
        assert part in text, part


async def test_the_tenant_can_complete_it_for_ten_days(client, files, codes):  # noqa: F811
    landlord, tenant, lease_id = await _signed_lease(client)
    key, _ = await _completed(client, landlord, tenant, lease_id, codes)
    path, asked = f"/inventory/{key}/additions", {"text": "Le robinet de la cuisine fuit"}
    assert (await client.post(path, headers=auth(landlord), json=asked)).status_code == 403
    r = await client.post(path, headers=auth(tenant), json=asked)
    assert r.status_code == 201, r.text
    addition = r.json()["additions"][0]["id"]
    assert (await client.post(f"{path}/{addition}/answer", headers=auth(tenant),
                              json={"accepted": True})).status_code == 403
    answer = {"accepted": False, "reason": "Déjà réparé"}
    assert (await client.post(f"{path}/{addition}/answer", headers=auth(landlord), json=answer)).status_code == 200
    r = await client.post(f"{path}/{addition}/answer", headers=auth(landlord), json={"accepted": True})
    assert r.status_code == 409, "an answer stands"
    text = await _pdf_text(client, tenant, key)
    assert "Le robinet de la cuisine fuit" in text and "Refusé par le bailleur" in text and "Déjà réparé" in text

    async with client._sessionmaker() as s:
        (await s.get(Inventory, uuid.UUID(key))).completed_at = naive_utcnow() - timedelta(days=11)
        await s.commit()
    r = await client.post(path, headers=auth(tenant), json=asked)
    assert (r.status_code, r.json()["detail"]) == (409, "addition_too_late")
    assert (await client.post(path, headers=auth(tenant), json={**asked, "heating": True})).status_code == 201


async def test_each_exports_the_findings_and_only_their_own_address(client, files, codes):  # noqa: F811
    landlord, tenant, lease_id = await _signed_lease(client)
    await _completed(client, landlord, tenant, lease_id, codes)
    mine = {}
    for role, user in (("landlord", landlord), ("tenant", tenant)):
        r = await client.get("/gdpr/export", headers=auth(user))
        assert r.status_code == 200, r.text
        [mine[role]] = r.json()["inventories"]
        assert mine[role]["items"][0]["condition"] == "good" and mine[role]["signature"]["party"] == role
    assert mine["landlord"]["landlord_address"] and "landlord_address" not in mine["tenant"]
    assert date.fromisoformat(mine["tenant"]["visit_date"])
