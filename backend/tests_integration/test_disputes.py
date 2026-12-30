"""An admin can move an incident through every status, close it and open it again."""

import pytest

from app.core.timeutils import naive_utcnow
from app.models.dispute import Dispute, DisputeCategory, DisputeStatus
from app.models.visits_and_leases import Lease
from tests_integration.conftest import auth, make_property, make_user


@pytest.mark.asyncio
async def test_an_incident_can_be_closed(client, sessionmaker_):
    tenant, landlord = await make_user(sessionmaker_), await make_user(sessionmaker_, role="landlord")
    admin = await make_user(sessionmaker_, role="admin")
    prop = await make_property(sessionmaker_, landlord)
    async with sessionmaker_() as s:
        lease = Lease(property_id=prop.id, landlord_id=landlord.id, tenant_id=tenant.id, start_date=naive_utcnow().date(),
                      rent_amount=500, deposit_amount=500, charges_amount=0, lease_type="meuble")
        s.add(lease)
        await s.flush()
        dispute = Dispute(lease_id=lease.id, raised_by_id=tenant.id, accused_id=landlord.id,
                          category=DisputeCategory.OTHER, title="Fuite", description="Sous l'évier")
        s.add(dispute)
        await s.commit()

    async def active() -> int:
        r = await client.get("/stats/tenant/overview", headers=auth(tenant))
        assert r.status_code == 200, r.text
        return r.json()["active_disputes"]

    async def update(**body) -> dict:
        r = await client.put(f"/disputes/{dispute.id}/admin-update", json=body, headers=auth(admin))
        assert r.status_code == 200, r.text
        return r.json()

    assert await active() == 1
    assert (await update(status="awaiting_response"))["status"] == DisputeStatus.AWAITING_RESPONSE.value
    closed = await update(close=True)
    assert closed["status"] == "closed" and closed["closed_at"]
    assert await active() == 0
    again = await update(status="under_review")
    assert again["status"] == "under_review" and again["closed_at"] is None
    assert (await update(status="closed"))["closed_at"]
