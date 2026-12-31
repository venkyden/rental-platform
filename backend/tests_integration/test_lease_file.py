"""Both parties read, sign and keep the same file, and no signature is lost or misplaced."""
import asyncio
import hashlib
from datetime import date
from uuid import UUID

import pytest

from app.models.user import User
from app.models.visits_and_leases import Lease
from app.routers import esign as esign_router
from app.services import notification_service
from app.services.notification_texts import text_of
from tests_integration.conftest import auth, make_property, make_user
from tests_integration.test_lease_create_deposit_cap import _payload, _setup

FIRST, SECOND = b"%PDF-1.4 first lease", b"%PDF-1.4 second lease"


@pytest.fixture
def files(monkeypatch):
    """Storage in memory, slow enough for two requests to overlap."""
    kept = {}

    async def upload(fileobj, filename, content_type, folder):
        await asyncio.sleep(0.05)
        key = f"{folder}/{len(kept)}-{filename}"
        kept[key] = fileobj.read()
        return {"key": key}

    async def download(key):
        await asyncio.sleep(0.05)
        return kept.get(key)

    async def delete(key):
        kept.pop(key, None)
        return True

    for name, fake in (("upload_file", upload), ("download_file", download), ("delete_file", delete)):
        monkeypatch.setattr(esign_router.storage, name, fake)
    return kept


@pytest.fixture
def codes(monkeypatch):
    sent = {}

    async def send(email, code, name):
        sent[email] = code
        return True

    monkeypatch.setattr(esign_router.email_service, "send_esign_code", send)
    return sent


async def _lease(client):
    """A lease from a listing with charges, both parties identity-checked."""
    sm = client._sessionmaker
    landlord, tenant = await make_user(sm, "landlord"), await make_user(sm, "tenant")
    prop = await make_property(sm, landlord)
    async with sm() as s:
        for user in (landlord, tenant):
            (await s.get(User, user.id)).identity_verified = True
        (await s.get(type(prop), prop.id)).charges = 50
        lease = Lease(property_id=prop.id, landlord_id=landlord.id, tenant_id=tenant.id,
                      start_date=date(2027, 1, 1), rent_amount=900,
                      charges_amount=0, deposit_amount=900, lease_type="meuble", status="generated")
        s.add(lease)
        await s.commit()
        await s.refresh(lease)
    return landlord, tenant, lease.id


async def _upload(client, landlord, lease_id, content):
    return await client.post(f"/esign/leases/{lease_id}/document", headers=auth(landlord),
                             files={"file": ("bail.pdf", content, "application/pdf")})


def _hash(content):
    return hashlib.sha256(content).hexdigest()


async def _sign(client, user, lease_id, codes):
    return await client.post(f"/esign/leases/{lease_id}/sign", headers=auth(user), json={
        "typed_name": "Test", "consent": True, "code": codes[user.email], "document_hash": _hash(FIRST)})


async def _ask_code(client, user, lease_id):
    r = await client.post(f"/esign/leases/{lease_id}/sign-code", headers=auth(user),
                          json={"document_hash": _hash(FIRST)})
    assert r.status_code == 200, r.text


async def test_both_parties_download_the_exact_uploaded_file(client, files):
    landlord, tenant, lease_id = await _lease(client)
    assert (await _upload(client, landlord, lease_id, FIRST)).status_code == 201
    for user in (landlord, tenant):
        r = await client.get(f"/leases/{lease_id}/download", headers=auth(user))
        assert r.status_code == 200, r.text
        assert r.content == FIRST
    stranger = await make_user(client._sessionmaker, "tenant")
    assert (await client.get(f"/leases/{lease_id}/download", headers=auth(stranger))).status_code == 403


async def test_a_changed_or_missing_file_is_never_served(client, files):
    landlord, _, lease_id = await _lease(client)
    await _upload(client, landlord, lease_id, FIRST)
    key = next(iter(files))
    files[key] = SECOND
    assert (await client.get(f"/leases/{lease_id}/download", headers=auth(landlord))).status_code == 409
    del files[key]
    assert (await client.get(f"/leases/{lease_id}/download", headers=auth(landlord))).status_code == 409


async def test_charges_typed_as_zero_stay_zero(client):
    landlord, application = await _setup(client, client._sessionmaker)
    async with client._sessionmaker() as s:
        from app.models.property import Property
        (await s.get(Property, application.property_id)).charges = 50
        await s.commit()
    r = await client.post("/leases/create", headers=auth(landlord),
                          json=_payload(application.id, "meuble", charges_override=0))
    assert r.status_code == 200, r.text
    async with client._sessionmaker() as s:
        lease = await s.get(Lease, UUID(r.json()["lease_id"]))
        assert float(lease.charges_amount) == 0


async def test_signing_at_the_same_moment_keeps_both_signatures(client, files, codes):
    landlord, tenant, lease_id = await _lease(client)
    await _upload(client, landlord, lease_id, FIRST)
    for user in (landlord, tenant):
        await _ask_code(client, user, lease_id)
    results = await asyncio.gather(*(_sign(client, u, lease_id, codes) for u in (landlord, tenant)))
    assert [r.status_code for r in results] == [200, 200], [r.text for r in results]
    status = (await client.get(f"/esign/leases/{lease_id}/status", headers=auth(tenant))).json()
    assert status["fully_signed"] is True
    assert sorted(status["signed_parties"]) == ["landlord", "tenant"]


@pytest.mark.parametrize("first", ["landlord", "tenant"])
async def test_the_other_party_is_told_it_is_their_turn(client, files, codes, monkeypatch, first):
    emails = []

    async def send(to, subject, *_):
        emails.append((to, subject))
        return True

    monkeypatch.setattr(notification_service.email_service, "send_notification", send)
    landlord, tenant, lease_id = await _lease(client)
    signer, other = (landlord, tenant) if first == "landlord" else (tenant, landlord)
    await _upload(client, landlord, lease_id, FIRST)
    for user in (signer, other):
        await _ask_code(client, user, lease_id)
    emails.clear()

    assert (await _sign(client, signer, lease_id, codes)).status_code == 200
    title = {text_of("lease_your_turn", language, {})[0] for language in ("fr", "en")}
    assert [to for to, subject in emails if subject in title] == [other.email]
    told = (await client.get("/notifications", headers=auth(other))).json()
    assert f"/leases/{lease_id}/sign" in str(told)

    emails.clear()
    assert (await _sign(client, other, lease_id, codes)).json()["fully_signed"] is True
    assert not [to for to, subject in emails if subject in title]  # nobody's turn any more


async def test_replacing_the_file_while_the_tenant_signs_never_moves_the_signature(client, files, codes):
    landlord, tenant, lease_id = await _lease(client)
    await _upload(client, landlord, lease_id, FIRST)
    await _ask_code(client, tenant, lease_id)
    await asyncio.gather(_sign(client, tenant, lease_id, codes), _upload(client, landlord, lease_id, SECOND))
    async with client._sessionmaker() as s:
        lease = await s.get(Lease, lease_id)
        if lease.document_hash == _hash(SECOND):
            assert lease.tenant_signature is None
            assert lease.signature_data["esign_audit"] == []
