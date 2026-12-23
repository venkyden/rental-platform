"""Who may see what about an applicant.

Applicants are told their checks are shared only with landlords who have had
their own identity checked. The server enforces it: an unchecked landlord sees
that an application exists, never who sent it or what was checked. A landlord
may open a conversation only with someone tied to the property (an
application, a visit or a lease), and an unknown email gets the same answer as
a stranger's, so the endpoint cannot be used to find out who has an account.
"""

import uuid
from datetime import date

import pytest

from tests_integration.conftest import auth, make_application, make_property, make_user
from app.models.user import User

pytestmark = pytest.mark.asyncio

BANDED = {"solvency_assurance": "MEDIUM", "solvency_ratio": ">=3.0", "solvency_reference_rent": 900}


async def _set(sm, user, **fields):
    async with sm() as s:
        u = await s.get(User, user.id)
        for k, v in fields.items():
            setattr(u, k, v)
        await s.commit()


async def _setup(client, landlord_checked: bool):
    sm = client._sessionmaker
    landlord = await make_user(sm, "landlord")
    if landlord_checked:
        await _set(sm, landlord, identity_verified=True)
    tenant = await make_user(sm, "tenant")
    await _set(sm, tenant, identity_verified=True, income_verified=True, income_data=BANDED)
    prop = await make_property(sm, landlord, status="active")
    app_ = await make_application(sm, tenant, prop)
    return landlord, tenant, prop, app_


async def test_unchecked_landlord_sees_no_applicant_details(client):
    landlord, tenant, _, app_ = await _setup(client, landlord_checked=False)

    rows = (await client.get("/applications/received", headers=auth(landlord))).json()
    assert [r["id"] for r in rows] == [str(app_.id)]
    assert rows[0]["tenant"] is None

    one = await client.get(f"/applications/{app_.id}", headers=auth(landlord))
    assert one.status_code == 200 and one.json()["tenant"] is None


async def test_checked_landlord_sees_banded_results(client):
    landlord, tenant, _, app_ = await _setup(client, landlord_checked=True)

    rows = (await client.get("/applications/received", headers=auth(landlord))).json()
    summary = rows[0]["tenant"]
    assert summary["income_band"] == ">=3.0"
    assert summary["identity_verified"] is True


async def test_the_applicant_always_sees_their_own_application(client):
    landlord, tenant, _, app_ = await _setup(client, landlord_checked=False)

    one = await client.get(f"/applications/{app_.id}", headers=auth(tenant))
    assert one.status_code == 200 and one.json()["tenant"]["id"] == str(tenant.id)


async def test_applications_on_deleted_listings_are_not_listed(client):
    landlord, tenant, prop, app_ = await _setup(client, landlord_checked=True)
    from app.models.property import Property
    async with client._sessionmaker() as s:
        p = await s.get(Property, prop.id)
        p.status = "deleted"
        await s.commit()

    rows = (await client.get("/applications/received", headers=auth(landlord))).json()
    assert rows == []


async def _open(client, landlord, prop, email):
    return await client.post(
        "/conversations",
        headers=auth(landlord),
        json={"property_id": str(prop.id), "tenant_email": email, "initial_message": "Hello"},
    )


async def test_landlord_can_message_an_applicant(client):
    landlord, tenant, prop, _ = await _setup(client, landlord_checked=True)
    r = await _open(client, landlord, prop, tenant.email)
    assert r.status_code == 200, r.text


async def test_landlord_can_message_a_tenant_with_a_lease(client):
    sm = client._sessionmaker
    landlord = await make_user(sm, "landlord")
    tenant = await make_user(sm, "tenant")
    prop = await make_property(sm, landlord, status="active")
    from app.models.visits_and_leases import Lease, LeaseType
    async with sm() as s:
        s.add(Lease(id=uuid.uuid4(), property_id=prop.id, landlord_id=landlord.id, tenant_id=tenant.id,
                    start_date=date(2026, 9, 1), rent_amount=900, deposit_amount=900, charges_amount=0,
                    lease_type=LeaseType.VIDE, status="generated"))
        await s.commit()
    r = await _open(client, landlord, prop, tenant.email)
    assert r.status_code == 200, r.text


async def test_stranger_and_unknown_email_get_the_same_answer(client):
    sm = client._sessionmaker
    landlord = await make_user(sm, "landlord")
    stranger = await make_user(sm, "tenant")
    prop = await make_property(sm, landlord, status="active")

    a = await _open(client, landlord, prop, stranger.email)
    b = await _open(client, landlord, prop, f"nobody-{uuid.uuid4().hex[:6]}@test.com")
    assert a.status_code == b.status_code == 404
    assert a.json() == b.json()


# ── Round two: every way a landlord reaches an applicant ──

async def test_unchecked_landlord_cannot_answer_and_learns_nothing(client):
    landlord, tenant, _, app_ = await _setup(client, landlord_checked=False)
    r = await client.patch(f"/applications/{app_.id}", headers=auth(landlord), json={"status": "reviewing"})
    assert r.status_code == 403
    assert "@" not in r.text and ">=3.0" not in r.text


async def test_checked_landlord_answer_returns_the_gated_view(client):
    landlord, tenant, _, app_ = await _setup(client, landlord_checked=True)
    r = await client.patch(f"/applications/{app_.id}", headers=auth(landlord), json={"status": "reviewing"})
    assert r.status_code == 200, r.text
    assert r.json()["tenant"]["id"] == str(tenant.id)


async def _band_for(client, reference_rent, listing_rent):
    sm = client._sessionmaker
    landlord = await make_user(sm, "landlord")
    await _set(sm, landlord, identity_verified=True)
    tenant = await make_user(sm, "tenant")
    data = {k: v for k, v in BANDED.items() if k != "solvency_reference_rent"}
    if reference_rent is not None:
        data["solvency_reference_rent"] = reference_rent
    await _set(sm, tenant, income_verified=True, income_data=data)
    prop = await make_property(sm, landlord, status="active")
    from app.models.property import Property
    async with sm() as s:
        (await s.get(Property, prop.id)).monthly_rent = listing_rent
        await s.commit()
    await make_application(sm, tenant, prop)
    (row,) = (await client.get("/applications/received", headers=auth(landlord))).json()
    return row["tenant"]


async def test_band_shown_when_measured_on_at_least_this_rent(client):
    t = await _band_for(client, reference_rent=900, listing_rent=850)
    assert t["income_band"] == ">=3.0" and t["band_below_listing_rent"] is False


async def test_band_withheld_when_measured_on_a_lower_rent(client):
    t = await _band_for(client, reference_rent=100, listing_rent=850)
    assert t["income_band"] is None and t["band_below_listing_rent"] is True
    assert t["income_verified"] is True  # the check still counts, the band does not


async def test_band_without_a_recorded_rent_is_withheld(client):
    t = await _band_for(client, reference_rent=None, listing_rent=850)
    # Withheld, and not described as "checked for a lower rent": nobody knows.
    assert t["income_band"] is None and t["band_below_listing_rent"] is False


async def test_cents_in_the_listing_rent_do_not_hide_the_band(client):
    t = await _band_for(client, reference_rent=850, listing_rent=850.50)
    assert t["income_band"] == ">=3.0" and t["band_below_listing_rent"] is False


async def _generate(client, landlord, prop, email, **extra):
    body = {"tenant_email": email, "rent_amount": 800, "start_date": "2026-09-01", "lease_type": "vide", **extra}
    return await client.post(f"/visits/leases/generate?property_id={prop.id}", headers=auth(landlord), json=body)


async def test_lease_generator_refuses_strangers_without_revealing_accounts(client):
    sm = client._sessionmaker
    landlord = await make_user(sm, "landlord")
    await _set(sm, landlord, identity_verified=True)
    stranger = await make_user(sm, "tenant")
    prop = await make_property(sm, landlord, status="active")
    a = await _generate(client, landlord, prop, stranger.email)
    b = await _generate(client, landlord, prop, f"nobody-{uuid.uuid4().hex[:6]}@test.com")
    assert a.status_code == b.status_code == 404 and a.json() == b.json()
    # and the refusal did not tie the stranger to the place
    assert (await _open(client, landlord, prop, stranger.email)).status_code == 404


async def test_lease_generator_for_an_accepted_applicant_caps_the_deposit(client):
    sm = client._sessionmaker
    landlord = await make_user(sm, "landlord")
    await _set(sm, landlord, identity_verified=True)
    tenant = await make_user(sm, "tenant")
    prop = await make_property(sm, landlord, status="active")
    app_ = await make_application(sm, tenant, prop)
    from app.models.application import Application
    async with sm() as s:
        (await s.get(Application, app_.id)).status = "approved"
        await s.commit()

    ok = await _generate(client, landlord, prop, tenant.email)
    assert ok.status_code == 200, ok.text
    from sqlalchemy import select
    from app.models.visits_and_leases import Lease
    async with sm() as s:
        lease = (await s.execute(select(Lease).where(Lease.tenant_id == tenant.id))).scalar_one()
    assert float(lease.deposit_amount) == 800.0  # one month for an unfurnished home, not two

    over = await _generate(client, landlord, prop, tenant.email, deposit_amount=1600)
    assert over.status_code == 400


# ── Round three: the "someone applied" notification ──

async def _apply_and_read_bell(client, landlord_checked: bool):
    sm = client._sessionmaker
    landlord = await make_user(sm, "landlord")
    if landlord_checked:
        await _set(sm, landlord, identity_verified=True)
    tenant = await make_user(sm, "tenant")
    await _set(sm, tenant, full_name="Asha Rao")
    prop = await make_property(sm, landlord, status="active")
    r = await client.post("/applications", json={"property_id": str(prop.id)}, headers=auth(tenant))
    assert r.status_code == 201, r.text
    bell = (await client.get("/notifications", headers=auth(landlord))).json()
    items = bell["notifications"] if isinstance(bell, dict) else bell
    return tenant, " ".join(f'{n.get("title")} {n.get("message")}' for n in items)


async def test_unchecked_landlord_is_not_told_who_applied(client):
    tenant, text = await _apply_and_read_bell(client, landlord_checked=False)
    assert "Someone applied" in text
    assert "Asha" not in text and tenant.email not in text


async def test_checked_landlord_is_told_who_applied(client):
    _, text = await _apply_and_read_bell(client, landlord_checked=True)
    assert "Asha Rao applied" in text
