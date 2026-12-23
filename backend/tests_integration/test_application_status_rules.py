"""
Application status rules: landlords decide (reviewing / approved / rejected);
withdrawing is the tenant's own act; a withdrawn application, or one a lease
was created from, is closed to landlord changes; a lease comes only from an
approved application.
"""
import pytest

from app.models.application import Application
from app.models.user import User
from tests_integration.conftest import auth, make_application, make_property, make_user


async def _setup(sm, status="pending"):
    landlord = await make_user(sm, "landlord")
    tenant = await make_user(sm, "tenant")
    async with sm() as s:
        (await s.get(User, landlord.id)).identity_verified = True
        await s.commit()
    prop = await make_property(sm, landlord)
    app_ = await make_application(sm, tenant, prop)
    if status != "pending":
        async with sm() as s:
            (await s.get(Application, app_.id)).status = status
            await s.commit()
    return landlord, tenant, app_


async def _status(sm, app_id):
    async with sm() as s:
        return (await s.get(Application, app_id)).status


@pytest.mark.asyncio
@pytest.mark.parametrize("target", ["reviewing", "approved", "rejected"])
async def test_landlord_can_decide(client, target):
    sm = client._sessionmaker
    landlord, _, app_ = await _setup(sm)
    r = await client.patch(f"/applications/{app_.id}", headers=auth(landlord), json={"status": target})
    assert r.status_code == 200, r.text
    assert await _status(sm, app_.id) == target


@pytest.mark.asyncio
@pytest.mark.parametrize("target", ["withdrawn", "pending"])
async def test_landlord_cannot_act_for_the_tenant(client, target):
    sm = client._sessionmaker
    landlord, _, app_ = await _setup(sm, "reviewing")
    r = await client.patch(f"/applications/{app_.id}", headers=auth(landlord), json={"status": target})
    assert r.status_code == 422
    assert await _status(sm, app_.id) == "reviewing"


@pytest.mark.asyncio
@pytest.mark.parametrize("closed", ["withdrawn", "lease_created"])
async def test_closed_application_cannot_be_reopened_by_landlord(client, closed):
    sm = client._sessionmaker
    landlord, _, app_ = await _setup(sm, closed)
    r = await client.patch(f"/applications/{app_.id}", headers=auth(landlord), json={"status": "approved"})
    assert r.status_code == 409
    assert await _status(sm, app_.id) == closed


@pytest.mark.asyncio
async def test_tenant_can_still_withdraw(client):
    sm = client._sessionmaker
    _, tenant, app_ = await _setup(sm, "reviewing")
    r = await client.delete(f"/applications/{app_.id}", headers=auth(tenant))
    assert r.status_code == 200, r.text
    assert await _status(sm, app_.id) == "withdrawn"


@pytest.mark.asyncio
@pytest.mark.parametrize("status", ["pending", "reviewing", "rejected", "withdrawn"])
async def test_no_lease_from_an_application_that_is_not_approved(client, status):
    sm = client._sessionmaker
    landlord, _, app_ = await _setup(sm, status)
    r = await client.post("/leases/create", headers=auth(landlord),
                          json={"application_id": str(app_.id), "lease_type": "vide", "start_date": "2027-01-01"})
    assert r.status_code == 400
    assert await _status(sm, app_.id) == status


@pytest.mark.asyncio
async def test_lease_from_an_approved_application(client):
    sm = client._sessionmaker
    landlord, _, app_ = await _setup(sm, "approved")
    r = await client.post("/leases/create", headers=auth(landlord),
                          json={"application_id": str(app_.id), "lease_type": "vide", "start_date": "2027-01-01"})
    assert r.status_code == 200, r.text
    assert await _status(sm, app_.id) == "lease_created"


@pytest.mark.asyncio
async def test_withdraw_and_lease_creation_never_both_win(client):
    """Fired together, a tenant's withdraw and a landlord's lease creation are
    serialised by the row lock: exactly one wins, never a lease on a
    withdrawn application, and no deadlock."""
    import asyncio
    from sqlalchemy import func, select
    from app.models.visits_and_leases import Lease

    sm = client._sessionmaker
    for _ in range(10):
        landlord, tenant, app_ = await _setup(sm, "approved")
        r_withdraw, r_lease = await asyncio.gather(
            client.delete(f"/applications/{app_.id}", headers=auth(tenant)),
            client.post("/leases/create", headers=auth(landlord),
                        json={"application_id": str(app_.id), "lease_type": "vide", "start_date": "2027-01-01"}),
        )
        status = await _status(sm, app_.id)
        async with sm() as s:
            leases = await s.scalar(select(func.count()).select_from(Lease).where(
                Lease.tenant_id == tenant.id, Lease.landlord_id == landlord.id))
        if r_lease.status_code == 200:
            # The lease won: the withdraw that followed is refused.
            assert r_withdraw.status_code == 409
            assert leases == 1 and status == "lease_created"
        else:
            # The withdraw won first: no lease was made.
            assert r_lease.status_code == 400
            assert leases == 0 and status == "withdrawn"


@pytest.mark.asyncio
async def test_tenant_cannot_withdraw_after_a_lease_was_created(client):
    sm = client._sessionmaker
    _, tenant, app_ = await _setup(sm, "lease_created")
    r = await client.delete(f"/applications/{app_.id}", headers=auth(tenant))
    assert r.status_code == 409
    assert await _status(sm, app_.id) == "lease_created"
