"""
The landlord's numbers must be real (2026-10-22 app-screens council).

`/stats/landlord/revenue-chart` used to invent a daily "views" figure with
`random.randint` "to look visually appealing", and the agency overview fell
back to a made-up 18.4 days to rent. These tests pin that every stats figure
comes from stored data: the same rows always give the same answer, untracked
figures are absent or null, and the landlord's places summary carries only
real fields (with the DPE class labelled by where it came from).
"""

import uuid
from datetime import date, timedelta

import pytest

from app.models.inventory import Inventory, InventoryStatus, InventoryType
from app.models.visits_and_leases import Lease, LeaseType, VisitSlot
from app.core.timeutils import utcnow

from tests_integration.conftest import auth, make_application, make_property, make_user

pytestmark = pytest.mark.asyncio


async def test_revenue_chart_is_deterministic_and_has_no_views(client):
    sm = client._sessionmaker
    landlord = await make_user(sm, "landlord")
    prop = await make_property(sm, landlord, status="active")
    for _ in range(2):
        await make_application(sm, await make_user(sm, "tenant"), prop)

    first = await client.get("/stats/landlord/revenue-chart?period=7D", headers=auth(landlord))
    second = await client.get("/stats/landlord/revenue-chart?period=7D", headers=auth(landlord))
    assert first.status_code == 200, first.text
    assert first.json() == second.json()

    points = first.json()["points"]
    assert all("views" not in p for p in points), "views are not tracked per day; none may be invented"
    assert sum(p["applications"] for p in points) == 2


async def test_agency_avg_rental_days_is_null_without_data(client):
    sm = client._sessionmaker
    pm = await make_user(sm, "property_manager")
    r = await client.get("/stats/agency/overview", headers=auth(pm))
    assert r.status_code == 200, r.text
    assert r.json()["avg_rental_days"] is None


async def test_tenant_scheduled_visits_counts_real_bookings(client):
    sm = client._sessionmaker
    landlord = await make_user(sm, "landlord")
    tenant = await make_user(sm, "tenant")
    prop = await make_property(sm, landlord, status="active")
    async with sm() as s:
        s.add(VisitSlot(
            id=uuid.uuid4(), property_id=prop.id, landlord_id=landlord.id, tenant_id=tenant.id,
            start_time=utcnow() + timedelta(days=2), end_time=utcnow() + timedelta(days=2, hours=1),
            is_booked=True,
        ))
        await s.commit()

    r = await client.get("/stats/tenant/overview", headers=auth(tenant))
    assert r.status_code == 200, r.text
    assert r.json()["scheduled_visits"] == 1


async def _set(sm, prop, **fields):
    from app.models.property import Property
    async with sm() as s:
        p = await s.get(Property, prop.id)
        for k, v in fields.items():
            setattr(p, k, v)
        await s.commit()


async def test_landlord_places_reports_only_real_fields(client):
    sm = client._sessionmaker
    landlord = await make_user(sm, "landlord")
    looked_up = await make_property(sm, landlord, status="active")
    typed = await make_property(sm, landlord)
    await _set(
        sm, looked_up,
        dpe_rating="C",
        photos=[{"url": "u1", "media_type": "photo"}, {"url": "u2", "media_type": "video"}, {"url": "u3"}],
        ownership_data={"dpe_assurance": "HIGH", "dpe_class": "C", "dpe_number": "2169E0000000X",
                        "dpe_ademe_address": "1 rue de Test"},
    )
    await _set(sm, typed, dpe_rating="D")
    await make_application(sm, await make_user(sm, "tenant"), looked_up)

    r = await client.get("/stats/landlord/places", headers=auth(landlord))
    assert r.status_code == 200, r.text
    places = {p["id"]: p for p in r.json()["places"]}

    a = places[str(looked_up.id)]
    assert a["status"] == "active"
    assert a["photo_count"] == 2 and a["video_count"] == 1
    assert a["dpe_rating"] == "C" and a["dpe_source"] == "ademe"
    assert a["pending_applications"] == 1
    assert a["lease_stage"] == "none" and a["move_in_done"] is False

    b = places[str(typed.id)]
    assert b["status"] == "draft"
    assert b["photo_count"] == 0 and b["video_count"] == 0
    assert b["dpe_rating"] == "D" and b["dpe_source"] == "typed"

    body = r.text
    assert "2169E0000000X" not in body and "dpe_ademe_address" not in body


async def test_landlord_places_lease_and_move_in_stages(client):
    sm = client._sessionmaker
    landlord = await make_user(sm, "landlord")
    tenant = await make_user(sm, "tenant")
    prop = await make_property(sm, landlord, status="active")
    async with sm() as s:
        lease = Lease(
            id=uuid.uuid4(), property_id=prop.id, landlord_id=landlord.id, tenant_id=tenant.id,
            start_date=date.today(), rent_amount=900, deposit_amount=900, charges_amount=0,
            lease_type=LeaseType.VIDE, status="signed",
        )
        s.add(lease)
        await s.flush()
        s.add(Inventory(id=uuid.uuid4(), lease_id=lease.id, type=InventoryType.MOVE_IN,
                        status=InventoryStatus.COMPLETED))
        await s.commit()

    r = await client.get("/stats/landlord/places", headers=auth(landlord))
    place = r.json()["places"][0]
    assert place["lease_stage"] == "signed"
    assert place["move_in_done"] is True


async def test_landlord_places_forbidden_for_tenant(client):
    sm = client._sessionmaker
    tenant = await make_user(sm, "tenant")
    r = await client.get("/stats/landlord/places", headers=auth(tenant))
    assert r.status_code == 403
