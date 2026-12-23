"""
Generating a lease posts a "lease ready" message to the tenant's conversation,
carrying only lease_id (the chat button builds the download path from it).
Only a verified landlord can generate one, and only for a tenant whose
application for the home they approved.
"""
from unittest.mock import patch

import pytest
from sqlalchemy import select, update

from app.models.messages import Conversation, Message
from app.models.user import User
from app.models.visits_and_leases import Lease
from tests_integration.conftest import auth, make_application, make_property, make_user


async def _verified_landlord(sm):
    landlord = await make_user(sm, "landlord")
    async with sm() as s:
        await s.execute(update(User).where(User.id == landlord.id).values(identity_verified=True))
        await s.commit()
    return landlord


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


async def _ready_messages(sm, prop, landlord, tenant):
    async with sm() as s:
        conv = await s.scalar(
            select(Conversation).where(
                Conversation.property_id == prop.id,
                Conversation.landlord_id == landlord.id,
                Conversation.tenant_id == tenant.id,
            )
        )
        if conv is None:
            return None, []
        msgs = (await s.scalars(select(Message).where(Message.conversation_id == conv.id))).all()
    return conv, [m for m in msgs if m.message_type == "lease_generated"]


@pytest.mark.asyncio
async def test_generated_lease_posts_ready_message_to_applicant(client):
    sm = client._sessionmaker
    landlord = await _verified_landlord(sm)
    tenant = await make_user(sm, "tenant")
    prop = await make_property(sm, landlord)
    await make_application(sm, tenant, prop, status="approved")

    r = await _generate(client, landlord, tenant, prop)
    assert r.status_code == 200, r.text
    lease_id = r.json()["download_url"].split("/")[2]

    conv, ready = await _ready_messages(sm, prop, landlord, tenant)
    assert conv is not None
    assert len(ready) == 1
    assert ready[0].extra_data == {"lease_id": lease_id}
    assert conv.unread_count_tenant >= 1

    # The tenant sees it in the conversation.
    r = await client.get(f"/conversations/{conv.id}", headers=auth(tenant))
    assert r.status_code == 200
    shown = [m for m in r.json()["messages"] if m["message_type"] == "lease_generated"]
    assert shown and shown[0]["metadata"]["lease_id"] == lease_id


@pytest.mark.asyncio
async def test_unverified_landlord_cannot_generate_a_lease(client):
    sm = client._sessionmaker
    landlord = await make_user(sm, "landlord")
    tenant = await make_user(sm, "tenant")
    prop = await make_property(sm, landlord)
    await make_application(sm, tenant, prop, status="approved")

    r = await _generate(client, landlord, tenant, prop)
    assert r.status_code == 403
    _, ready = await _ready_messages(sm, prop, landlord, tenant)
    assert ready == []


@pytest.mark.asyncio
async def test_unlinked_tenant_gets_no_message(client):
    """A lease naming someone with no application or conversation for this home
    is refused, and nothing reaches their inbox."""
    sm = client._sessionmaker
    landlord = await _verified_landlord(sm)
    stranger = await make_user(sm, "tenant")
    prop = await make_property(sm, landlord)

    r = await _generate(client, landlord, stranger, prop)
    assert r.status_code == 404
    conv, ready = await _ready_messages(sm, prop, landlord, stranger)
    assert conv is None and ready == []


@pytest.mark.asyncio
async def test_lease_still_created_when_message_fails(client):
    sm = client._sessionmaker
    landlord = await _verified_landlord(sm)
    tenant = await make_user(sm, "tenant")
    prop = await make_property(sm, landlord)
    await make_application(sm, tenant, prop, status="approved")

    with patch("app.routers.messages.create_system_message", side_effect=RuntimeError("boom")):
        r = await _generate(client, landlord, tenant, prop)
    assert r.status_code == 200, r.text
    lease_id = r.json()["download_url"].split("/")[2]

    async with sm() as s:
        assert await s.get(Lease, lease_id) is not None


@pytest.mark.asyncio
async def test_withdrawn_application_is_not_a_link(client):
    sm = client._sessionmaker
    landlord = await _verified_landlord(sm)
    tenant = await make_user(sm, "tenant")
    prop = await make_property(sm, landlord)
    app_row = await make_application(sm, tenant, prop, status="approved")
    from app.models.application import Application
    async with sm() as s:
        await s.execute(update(Application).where(Application.id == app_row.id).values(status="withdrawn"))
        await s.commit()

    r = await _generate(client, landlord, tenant, prop)
    assert r.status_code == 404
    _, ready = await _ready_messages(sm, prop, landlord, tenant)
    assert ready == []
