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

BANDED = {"solvency_assurance": "MEDIUM", "solvency_ratio": ">=3.0"}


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
