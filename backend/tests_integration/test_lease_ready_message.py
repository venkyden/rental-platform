"""
Generating a lease posts a "lease ready" message to the tenant's conversation,
carrying only lease_id (the chat button builds the download path from it).
"""
from unittest.mock import patch

import pytest
from sqlalchemy import select

from app.models.messages import Conversation, Message
from app.models.visits_and_leases import Lease
from tests_integration.conftest import auth, make_property, make_user


async def _generate(client, landlord, tenant, prop):
    return await client.post(
        f"/visits/leases/generate?property_id={prop.id}",
        headers=auth(landlord),
        json={
            "tenant_email": tenant.email,
            "rent_amount": 650,
            "start_date": "2027-01-01",
            "lease_type": "meuble",
            "deposit_amount": 1300,
        },
    )


@pytest.mark.asyncio
async def test_generated_lease_posts_ready_message_to_tenant(client):
    sm = client._sessionmaker
    landlord = await make_user(sm, "landlord")
    tenant = await make_user(sm, "tenant")
    prop = await make_property(sm, landlord)

    r = await _generate(client, landlord, tenant, prop)
    assert r.status_code == 200, r.text
    lease_id = r.json()["download_url"].split("/")[2]

    async with sm() as s:
        conv = await s.scalar(
            select(Conversation).where(
                Conversation.property_id == prop.id,
                Conversation.landlord_id == landlord.id,
                Conversation.tenant_id == tenant.id,
            )
        )
        assert conv is not None
        msgs = (await s.scalars(select(Message).where(Message.conversation_id == conv.id))).all()
    ready = [m for m in msgs if m.message_type == "lease_generated"]
    assert len(ready) == 1
    assert ready[0].extra_data == {"lease_id": lease_id}
    assert conv.unread_count_tenant >= 1

    # The tenant sees it in the conversation, and can download the lease.
    r = await client.get(f"/conversations/{conv.id}", headers=auth(tenant))
    assert r.status_code == 200
    shown = [m for m in r.json()["messages"] if m["message_type"] == "lease_generated"]
    assert shown and shown[0]["metadata"]["lease_id"] == lease_id


@pytest.mark.asyncio
async def test_lease_still_created_when_message_fails(client):
    sm = client._sessionmaker
    landlord = await make_user(sm, "landlord")
    tenant = await make_user(sm, "tenant")
    prop = await make_property(sm, landlord)

    with patch("app.routers.messages.create_system_message", side_effect=RuntimeError("boom")):
        r = await _generate(client, landlord, tenant, prop)
    assert r.status_code == 200, r.text
    lease_id = r.json()["download_url"].split("/")[2]

    async with sm() as s:
        assert await s.get(Lease, lease_id) is not None
