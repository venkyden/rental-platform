"""GET /leases/ must list a user's leases. The tenant home and the tenant's
applications page read it to offer "Read and sign your lease"; before this fix
it answered 500 as soon as the user had any lease, because the response model
declared `start_date` a string while the column holds a date."""

import uuid
from datetime import date

import pytest

from tests_integration.conftest import auth, make_application, make_property, make_user
from app.models.visits_and_leases import Lease, LeaseType

pytestmark = pytest.mark.asyncio


async def _lease(sm, landlord, tenant, prop):
    async with sm() as s:
        lease = Lease(
            id=uuid.uuid4(), property_id=prop.id, landlord_id=landlord.id, tenant_id=tenant.id,
            start_date=date(2026, 9, 1), rent_amount=900, deposit_amount=900, charges_amount=0,
            lease_type=LeaseType.VIDE, status="generated",
        )
        s.add(lease)
        await s.commit()
        return lease


async def test_both_parties_can_list_a_lease(client):
    sm = client._sessionmaker
    landlord = await make_user(sm, "landlord")
    tenant = await make_user(sm, "tenant")
    prop = await make_property(sm, landlord, status="active")
    await make_application(sm, tenant, prop)
    lease = await _lease(sm, landlord, tenant, prop)

    for user in (tenant, landlord):
        r = await client.get("/leases/", headers=auth(user))
        assert r.status_code == 200, r.text
        rows = r.json()
        assert [row["id"] for row in rows] == [str(lease.id)]
        assert rows[0]["start_date"] == "2026-09-01"
        assert rows[0]["document_present"] is False

    async with sm() as s:
        (await s.get(Lease, lease.id)).document_hash = "0" * 64
        await s.commit()
    rows = (await client.get("/leases/", headers=auth(tenant))).json()
    assert rows[0]["document_present"] is True


async def test_a_stranger_sees_no_lease(client):
    sm = client._sessionmaker
    landlord = await make_user(sm, "landlord")
    tenant = await make_user(sm, "tenant")
    stranger = await make_user(sm, "tenant")
    prop = await make_property(sm, landlord, status="active")
    await _lease(sm, landlord, tenant, prop)

    r = await client.get("/leases/", headers=auth(stranger))
    assert r.status_code == 200 and r.json() == []
