"""The first payment of a signed lease, on a real database. Every name and account here is invented."""
from datetime import date, timedelta

import pytest
from sqlalchemy import select, text

from app.models.agency import Agency
from app.models.notification import Notification
from app.models.property import Property
from app.models.visits_and_leases import Lease
from app.routers.lease_payment import _same_name
from tests_integration.conftest import auth, make_user
from tests_integration.test_inventories import _signed_lease as _lease_signed_by_both
from tests_integration.test_lease_file import files  # noqa: F401 (fixture)

IBAN, OTHER = "FR1420041010050500013M02606", "DE89370400440532013000"  # published examples


@pytest.fixture
def bank_codes(monkeypatch):
    sent = []

    async def send(email, code, name, last_figures):
        sent.append((email, code, last_figures))
        return True

    monkeypatch.setattr("app.services.email.email_service.send_bank_code", send)
    return sent


async def _signed_lease(client, **more):
    landlord, tenant, lease_id = await _lease_signed_by_both(client, **more)
    async with client._sessionmaker() as s:
        (await s.get(Lease, lease_id)).signature_data = {
            "esign_audit": [{"party": "landlord", "display_name": landlord.full_name}]}
        await s.commit()
    return landlord, tenant, lease_id


def _url(lease_id, part=""):
    return f"/leases/{lease_id}/first-payment{part}"


async def _give(client, landlord, lease_id, codes, iban=IBAN, holder=None):
    body = {"iban": iban, "holder": holder or landlord.full_name}
    r = await client.post(_url(lease_id, "/code"), headers=auth(landlord), json=body)
    assert r.status_code == 200, r.text
    return await client.put(_url(lease_id), headers=auth(landlord), json={**body, "code": codes[-1][1]})


async def _read(client, user, lease_id):
    return (await client.get(_url(lease_id), headers=auth(user))).json()


async def _mark(client, user, lease_id, action, part):
    return await client.post(_url(lease_id, f"/{action}"), headers=auth(user), json={"part": part})


async def _lease_row(client, lease_id):
    async with client._sessionmaker() as s:
        return await s.get(Lease, lease_id)


async def test_from_the_bank_details_to_the_money_received(client, bank_codes):
    landlord, tenant, lease_id = await _signed_lease(client)
    assert (await _read(client, tenant, lease_id))["bank"] is None
    r = await _give(client, landlord, lease_id, bank_codes, iban="fr14 2004 1010 0505 0001 3m02 606")
    assert r.status_code == 200, r.text
    assert bank_codes[0][::2] == (landlord.email, "2606")
    assert r.json()["bank"]["iban"] == "2606" and r.json()["can_change"]
    seen = await _read(client, tenant, lease_id)
    assert seen["bank"]["iban"] == IBAN and seen["bank"]["name_matches"] is True and not seen["can_change"]
    assert [p["part"] for p in seen["parts"]] == ["deposit", "rent"]
    async with client._sessionmaker() as s:
        raw = await s.scalar(text("SELECT first_payment FROM leases WHERE id = :id"), {"id": lease_id})
    assert IBAN not in raw and landlord.full_name not in raw

    for part in ("deposit", "rent"):
        assert (await _mark(client, tenant, lease_id, "paid", part)).status_code == 200
        r = await _mark(client, landlord, lease_id, "received", part)
    assert r.json()["bank"] is None and not r.json()["can_change"]
    assert all(p["paid_at"] and p["received_at"] for p in r.json()["parts"])
    assert set((await _lease_row(client, lease_id)).first_payment) == {"deposit", "rent"}
    r = await client.post(_url(lease_id, "/code"), headers=auth(landlord), json={"iban": IBAN, "holder": "X Y"})
    assert (r.status_code, r.json()["detail"]) == (409, "payment_started")
    async with client._sessionmaker() as s:
        said = [n.title for n in await s.scalars(select(Notification).order_by(Notification.created_at))]
    assert said == ["Les coordonnées bancaires sont prêtes", *["Votre locataire indique avoir payé",
                                                               "Votre paiement est bien arrivé"] * 2]


async def test_nothing_before_both_have_signed_nor_for_strangers(client, bank_codes):
    landlord, tenant, lease_id = await _signed_lease(client, status="awaiting_signatures")
    body = {"iban": IBAN, "holder": landlord.full_name}
    for user in (landlord, tenant):
        assert (await client.get(_url(lease_id), headers=auth(user))).json()["detail"] == "payment_lease_not_signed"
    assert (await client.post(_url(lease_id, "/code"), headers=auth(landlord), json=body)).status_code == 409
    stranger = await make_user(client._sessionmaker, "landlord")
    assert (await client.get(_url(lease_id), headers=auth(stranger))).status_code == 404
    assert (await client.post(_url(lease_id, "/code"), headers=auth(stranger), json=body)).status_code == 404
    assert bank_codes == []


async def test_each_side_only_does_its_own_part(client, bank_codes):
    landlord, tenant, lease_id = await _signed_lease(client)
    body = {"iban": IBAN, "holder": tenant.full_name}
    assert (await client.post(_url(lease_id, "/code"), headers=auth(tenant), json=body)).status_code == 403
    assert (await client.put(_url(lease_id), headers=auth(tenant), json={**body, "code": "1"})).status_code == 403
    assert (await _mark(client, tenant, lease_id, "paid", "rent")).json()["detail"] == "payment_no_bank"
    assert (await _mark(client, tenant, lease_id, "received", "rent")).status_code == 403
    assert (await _mark(client, landlord, lease_id, "paid", "rent")).status_code == 403


async def test_the_code_confirms_one_account_only(client, bank_codes):
    landlord, _, lease_id = await _signed_lease(client)
    body = {"iban": IBAN, "holder": landlord.full_name}
    await client.post(_url(lease_id, "/code"), headers=auth(landlord), json=body)
    good = bank_codes[-1][1]
    r = await client.put(_url(lease_id), headers=auth(landlord), json={**body, "iban": OTHER, "code": good})
    assert r.json()["detail"] == "sign_code_wrong"
    bad = f"{(int(good) + 1) % 1_000_000:06d}"
    for _ in range(4):
        r = await client.put(_url(lease_id), headers=auth(landlord), json={**body, "code": bad})
    r = await client.put(_url(lease_id), headers=auth(landlord), json={**body, "code": good})
    assert r.json()["detail"] == "sign_code_expired"


@pytest.mark.parametrize("iban", ["FR1420041010050500013M02607", "FR14", "", "4970 1012 3456 7890", "FR14é0041010050500013M02606"])
async def test_a_wrong_iban_is_refused_without_repeating_it(client, bank_codes, iban):
    landlord, _, lease_id = await _signed_lease(client)
    r = await client.post(_url(lease_id, "/code"), headers=auth(landlord), json={"iban": iban, "holder": "A B"})
    assert (r.status_code, r.json()) == (422, {"detail": "iban_wrong"})


async def test_another_name_is_flagged_even_if_the_listing_says_so(client, bank_codes):
    """The listing can still be edited after the signature; the signed lease can't."""
    landlord, tenant, lease_id = await _signed_lease(client, owner={"kind": "personne_morale", "company_name": "Zeta Immo"})
    assert (await _give(client, landlord, lease_id, bank_codes, holder="Zeta Immo")).json()["bank"]["name_matches"] is False
    for kind, same in (("personne_physique", False), ("personne_morale", True)):  # a private landlord's lease prints no company
        async with client._sessionmaker() as s:
            (await s.get(Lease, lease_id)).terms = {"answers": {"company_name": "Zeta Immo", "landlord_kind": kind}}
            await s.commit()
        r = await _give(client, landlord, lease_id, bank_codes, holder="ZETA IMMO")
        assert r.json()["bank"]["name_matches"] is same


@pytest.mark.parametrize("holder, same", [
    ("Mme DUPRÉ-Exemple Zoé", True), ("zoe dupre exemple", True), ("Zoé Exemple", False), ("Zoé Dupré Exemple Autre", False),
    ("M. ou Mme Dupré Exemple", False), ("M.", False)])
def test_only_the_whole_name_counts(holder, same):
    assert _same_name(holder, ["Zoé Dupré-Exemple"]) is same


@pytest.mark.parametrize("status, same", [("approved", True), ("pending", False)])
async def test_an_agency_counts_only_while_approved(client, bank_codes, status, same):
    landlord, _, lease_id = await _signed_lease(client, by_agency=True)
    async with client._sessionmaker() as s:
        s.add(Agency(user_id=landlord.id, siren="123456789", name="Agence Exemple", card_number="CPI 0000",
                     card_issuer="CCI", card_expires_on=date.today() + timedelta(days=30), status=status,
                     run_by_user=True, guarantor="none"))
        await s.commit()
    r = await _give(client, landlord, lease_id, bank_codes, holder="Agence Exemple")
    assert r.json()["bank"]["name_matches"] is same


async def test_a_change_warns_the_tenant_and_stops_once_paid(client, bank_codes):
    landlord, tenant, lease_id = await _signed_lease(client)
    await _give(client, landlord, lease_id, bank_codes)
    assert (await _give(client, landlord, lease_id, bank_codes, iban=OTHER)).status_code == 200
    seen = await _read(client, tenant, lease_id)
    assert seen["bank"]["iban"] == OTHER and seen["bank"]["changed_at"]
    async with client._sessionmaker() as s:
        said = {n.title for n in await s.scalars(select(Notification).where(Notification.user_id == tenant.id))}
    assert "Les coordonnées bancaires ont changé" in said
    await client.post(_url(lease_id, "/code"), headers=auth(landlord), json={"iban": IBAN, "holder": "A B"})
    await _mark(client, tenant, lease_id, "paid", "deposit")
    r = await client.put(_url(lease_id), headers=auth(landlord), json={"iban": IBAN, "holder": "A B", "code": bank_codes[-1][1]})
    assert r.json()["detail"] == "payment_started"


async def test_a_deposit_received_another_way_leaves_the_rent_to_arrange(client, bank_codes):
    landlord, tenant, lease_id = await _signed_lease(client)
    assert (await _mark(client, landlord, lease_id, "received", "deposit")).json()["can_change"]
    assert (await _give(client, landlord, lease_id, bank_codes)).status_code == 200
    assert (await _read(client, tenant, lease_id))["bank"]["iban"] == IBAN


async def test_no_deposit_means_one_payment(client, bank_codes):
    landlord, tenant, lease_id = await _signed_lease(client)
    async with client._sessionmaker() as s:
        lease = await s.get(Lease, lease_id)
        lease.deposit_amount, lease.deposit_due = 0, "keys"
        await s.commit()
    await _give(client, landlord, lease_id, bank_codes)
    assert [p["part"] for p in (await _read(client, tenant, lease_id))["parts"]] == ["rent"]
    assert (await _mark(client, tenant, lease_id, "paid", "deposit")).json()["detail"] == "payment_nothing_due"
    assert (await _mark(client, landlord, lease_id, "received", "rent")).json()["bank"] is None


async def test_the_export_and_the_erasure(client, bank_codes):
    landlord, tenant, lease_id = await _signed_lease(client)
    await _give(client, landlord, lease_id, bank_codes)
    await _mark(client, tenant, lease_id, "paid", "rent")
    mine = (await client.get("/gdpr/export", headers=auth(landlord))).json()["leases"][0]["first_payment"]
    theirs = (await client.get("/gdpr/export", headers=auth(tenant))).json()["leases"][0]["first_payment"]
    assert mine["iban"] == IBAN and set(theirs) == {"rent"}
    r = await client.request("DELETE", "/gdpr/delete", headers=auth(landlord))
    assert r.status_code == 200, r.text
    assert set((await _lease_row(client, lease_id)).first_payment) == {"rent"}


async def test_the_listing_says_when_the_deposit_is_due(client):
    landlord, _, lease_id = await _signed_lease(client)
    home = (await _lease_row(client, lease_id)).property_id
    assert (await client.get(f"/properties/{home}", headers=auth(landlord))).json()["deposit_due"] == "signing"
    r = await client.put(f"/properties/{home}", headers=auth(landlord), json={"deposit_due": "keys"})
    assert r.status_code == 200, r.text
    assert (await client.put(f"/properties/{home}", headers=auth(landlord), json={"deposit_due": None})).status_code == 422
    async with client._sessionmaker() as s:
        assert (await s.get(Property, home)).deposit_due == "keys"
    assert (await _lease_row(client, lease_id)).deposit_due == "signing"  # fixed when the lease was created
