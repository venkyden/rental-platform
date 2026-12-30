"""
Adding the lease posts a "lease ready" message to the tenant's conversation,
carrying only lease_id (the chat button builds the download path from it).
"""
from unittest.mock import patch

import pytest
from sqlalchemy import select, update

from app.models.messages import Conversation, Message
from app.models.user import User
from app.models.visits_and_leases import Lease
from tests_integration.conftest import auth, make_application, make_property, make_user
from tests_integration.test_lease_file import FIRST, files  # noqa: F401 (fixture)


async def _verified_landlord(sm):
    landlord = await make_user(sm, "landlord")
    async with sm() as s:
        await s.execute(update(User).where(User.id == landlord.id).values(identity_verified=True))
        await s.commit()
    return landlord


async def _add_lease(client, landlord, application):
    """The landlord's own PDF: open the lease, then add the file."""
    r = await client.post("/leases/create", headers=auth(landlord), json={
        "application_id": str(application.id), "start_date": "2027-01-01", "lease_type": "meuble"})
    if r.status_code != 200:
        return r
    r = await client.post(f"/esign/leases/{r.json()['lease_id']}/document", headers=auth(landlord),
                          files={"file": ("bail.pdf", FIRST, "application/pdf")})
    assert r.status_code == 201, r.text
    return r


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
async def test_generated_lease_posts_ready_message_to_applicant(client, files):  # noqa: F811
    sm = client._sessionmaker
    landlord = await _verified_landlord(sm)
    tenant = await make_user(sm, "tenant")
    prop = await make_property(sm, landlord)
    application = await make_application(sm, tenant, prop, status="approved")

    r = await _add_lease(client, landlord, application)
    lease_id = r.json()["lease_id"]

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
async def test_unverified_landlord_cannot_generate_a_lease(client, files):  # noqa: F811
    sm = client._sessionmaker
    landlord = await make_user(sm, "landlord")
    tenant = await make_user(sm, "tenant")
    prop = await make_property(sm, landlord)
    application = await make_application(sm, tenant, prop, status="approved")

    r = await _add_lease(client, landlord, application)
    assert r.status_code == 403
    _, ready = await _ready_messages(sm, prop, landlord, tenant)
    assert ready == []


@pytest.mark.asyncio
async def test_lease_still_created_when_message_fails(client, files):  # noqa: F811
    sm = client._sessionmaker
    landlord = await _verified_landlord(sm)
    tenant = await make_user(sm, "tenant")
    prop = await make_property(sm, landlord)
    application = await make_application(sm, tenant, prop, status="approved")

    with patch("app.routers.messages.create_system_message", side_effect=RuntimeError("boom")):
        r = await _add_lease(client, landlord, application)
    lease_id = r.json()["lease_id"]

    async with sm() as s:
        assert await s.get(Lease, lease_id) is not None
