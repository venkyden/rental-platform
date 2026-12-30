"""
Visit meeting-link privacy (domain audit #4, 2026-07-05).

The list of free times is unauthenticated: it must never carry the private
video-call link, and the link must not be derivable from the public slot id.
Only the visitor and the landlord read it, from their own visits.
"""
import pytest

from app.models.user import User
from app.models.visits_and_leases import VisitSlot
from tests_integration.conftest import make_user, make_property, make_slot, auth


async def _by_video(client, sm):
    landlord = await make_user(sm, "landlord")
    tenant = await make_user(sm, "tenant")
    prop = await make_property(sm, landlord, status="active")
    slot = await make_slot(sm, prop, landlord)
    async with sm() as s:
        (await s.get(VisitSlot, slot.id)).is_video = True
        (await s.get(User, landlord.id)).identity_verified = True
        await s.commit()
    assert (await client.post(f"/visits/book/{slot.id}", headers=auth(tenant))).status_code == 200
    r = await client.post(f"/visits/slots/{slot.id}/confirm", headers=auth(landlord))
    assert r.status_code == 200, r.text
    return landlord, tenant, prop, slot, r.json()["meeting_link"]


@pytest.mark.asyncio
async def test_meeting_link_not_derivable_from_slot_id(client):
    _, _, _, slot, link = await _by_video(client, client._sessionmaker)
    assert link and str(slot.id) not in link


@pytest.mark.asyncio
async def test_meeting_link_readable_by_tenant_and_landlord_only(client):
    sm = client._sessionmaker
    landlord, tenant, _, _, link = await _by_video(client, sm)
    stranger = await make_user(sm, "tenant")
    for user in (tenant, landlord):
        [visit] = (await client.get("/visits/mine", headers=auth(user))).json()
        assert visit["meeting_link"] == link
    assert (await client.get("/visits/mine", headers=auth(stranger))).json() == []
    assert (await client.get("/visits/mine")).status_code in (401, 403)


@pytest.mark.asyncio
async def test_public_slot_listing_schema_cannot_carry_meeting_link(client):
    """The public list uses a schema without meeting_link, so no filter change
    can ever leak the private URL from an unauthenticated endpoint."""
    sm = client._sessionmaker
    landlord, _, prop, _, link = await _by_video(client, sm)
    await make_slot(sm, prop, landlord)
    r = await client.get(f"/visits/slots/{prop.id}")
    assert r.status_code == 200 and len(r.json()) == 1
    assert "meeting_link" not in r.text and link not in r.text
