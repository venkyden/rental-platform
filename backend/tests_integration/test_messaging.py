"""
Messaging endpoint tests (domain audit #5): content validation + scam advisories.
"""
import pytest

from app.models.user import User
from tests_integration.conftest import make_application, make_user, make_property, auth


async def _conversation(client, sm):
    """Landlord opens a conversation with a tenant; returns (landlord, tenant, conv_id)."""
    landlord = await make_user(sm, "landlord")
    async with sm() as s:
        (await s.get(User, landlord.id)).identity_verified = True
        await s.commit()
    tenant = await make_user(sm, "tenant")
    prop = await make_property(sm, landlord)
    await make_application(sm, tenant, prop)
    r = await client.post(
        "/conversations",
        headers=auth(landlord),
        json={
            "property_id": str(prop.id),
            "tenant_email": tenant.email,
            "initial_message": "Hi, the flat is available — happy to arrange a viewing.",
        },
    )
    assert r.status_code == 200, r.text
    return landlord, tenant, r.json()["id"]


@pytest.mark.asyncio
async def test_empty_message_rejected(client):
    landlord, tenant, conv_id = await _conversation(client, client._sessionmaker)
    r = await client.post(
        f"/conversations/{conv_id}/messages",
        headers=auth(tenant),
        json={"content": ""},
    )
    assert r.status_code == 422


@pytest.mark.asyncio
async def test_oversized_message_rejected(client):
    landlord, tenant, conv_id = await _conversation(client, client._sessionmaker)
    r = await client.post(
        f"/conversations/{conv_id}/messages",
        headers=auth(tenant),
        json={"content": "x" * 5001},
    )
    assert r.status_code == 422


@pytest.mark.asyncio
async def test_scam_message_gets_advisory_in_thread(client):
    landlord, tenant, conv_id = await _conversation(client, client._sessionmaker)
    # Fraudster-style message from the landlord side.
    r = await client.post(
        f"/conversations/{conv_id}/messages",
        headers=auth(landlord),
        json={"content": "Send the deposit by Western Union before the visit to reserve it."},
    )
    assert r.status_code == 200
    assert "off_platform_payment" in r.json()["safety_advisories"]
    assert "pay_before_visit" in r.json()["safety_advisories"]

    # The reader (tenant) also sees the advisory when loading the thread.
    thread = await client.get(f"/conversations/{conv_id}", headers=auth(tenant))
    assert thread.status_code == 200
    scam_msgs = [m for m in thread.json()["messages"] if m["safety_advisories"]]
    assert scam_msgs and "pay_before_visit" in scam_msgs[0]["safety_advisories"]


@pytest.mark.asyncio
async def test_normal_message_has_no_advisory(client):
    landlord, tenant, conv_id = await _conversation(client, client._sessionmaker)
    r = await client.post(
        f"/conversations/{conv_id}/messages",
        headers=auth(tenant),
        json={"content": "Great, is Saturday morning available for a visit?"},
    )
    assert r.status_code == 200
    assert r.json()["safety_advisories"] == []


@pytest.mark.asyncio
async def test_client_cannot_forge_typed_message_or_metadata(client):
    """A forged lease_generated message with its own download_url would steer
    the other party's authenticated download: people send plain text only."""
    landlord, tenant, conv_id = await _conversation(client, client._sessionmaker)
    r = await client.post(
        f"/conversations/{conv_id}/messages",
        headers=auth(landlord),
        json={
            "content": "Your lease is ready.",
            "message_type": "lease_generated",
            "metadata": {"lease_id": "x", "download_url": "https://attacker.example/steal"},
        },
    )
    assert r.status_code == 200, r.text
    r = await client.get(f"/conversations/{conv_id}", headers=auth(tenant))
    sent = [m for m in r.json()["messages"] if m["content"] == "Your lease is ready."]
    assert len(sent) == 1
    assert sent[0]["message_type"] == "text"
    assert not sent[0]["metadata"]


@pytest.mark.asyncio
async def test_no_message_response_carries_the_other_persons_email(client):
    """Both sides talk in the app: neither needs, nor consented to share, an email address."""
    landlord, tenant, conv_id = await _conversation(client, client._sessionmaker)
    other_tenant = await make_user(client._sessionmaker, "tenant")
    prop = await make_property(client._sessionmaker, landlord)
    await make_application(client._sessionmaker, other_tenant, prop)
    created = await client.post("/conversations", headers=auth(landlord), json={
        "property_id": str(prop.id), "tenant_email": other_tenant.email, "initial_message": "Hello",
    })
    assert created.status_code == 200, created.text
    assert other_tenant.email not in created.text

    for reader, other in ((landlord, tenant), (tenant, landlord)):
        for path in ("/inbox", f"/conversations/{conv_id}"):
            r = await client.get(path, headers=auth(reader))
            assert r.status_code == 200, r.text
            assert other.email not in r.text, path
