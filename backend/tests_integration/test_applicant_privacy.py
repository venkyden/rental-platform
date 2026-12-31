"""Who may see what about an applicant.

Applicants are told their checks are shared only with landlords whose own
identity has been checked: an unchecked landlord sees that an application
exists, never who sent it. A landlord may write to, or make a lease for, only
someone tied to the property, and an unknown id gets the same answer as a
stranger's, so neither endpoint reveals who has an account.
"""
import uuid
from datetime import date

import pytest
from sqlalchemy import func, select

from app.models.application import Application
from app.models.user import User
from app.models.visits_and_leases import Lease, VisitSlot
from tests_integration.conftest import auth, make_application, make_property, make_slot, make_user

pytestmark = pytest.mark.asyncio

LETTER = "I am Asha Rao, call me."


async def _landlord(sm, checked):
    landlord = await make_user(sm, "landlord")
    async with sm() as s:
        (await s.get(User, landlord.id)).identity_verified = checked
        await s.commit()
    return landlord


async def _setup(client, checked, status="pending"):
    sm = client._sessionmaker
    landlord = await _landlord(sm, checked)
    tenant = await make_user(sm, "tenant")
    prop = await make_property(sm, landlord, status="active")
    app_ = await make_application(sm, tenant, prop, status=status)
    async with sm() as s:
        (await s.get(Application, app_.id)).cover_letter = LETTER
        await s.commit()
    return landlord, tenant, prop, app_


@pytest.mark.parametrize("checked", [False, True])
async def test_only_a_checked_landlord_sees_who_applied(client, checked):
    landlord, tenant, _, app_ = await _setup(client, checked)
    (listed,) = (await client.get("/applications/received", headers=auth(landlord))).json()
    r = await client.get(f"/applications/{app_.id}", headers=auth(landlord))
    assert r.status_code == 200
    for row in (listed, r.json()):
        assert row["id"] == str(app_.id)
        if checked:
            assert row["tenant"]["id"] == str(tenant.id) and row["cover_letter"] == LETTER
        else:
            assert row["tenant"] is None and row["cover_letter"] is None
        assert tenant.email not in str(row)  # they talk on Roomivo


async def test_the_applicant_always_sees_their_own_application(client):
    _, tenant, _, app_ = await _setup(client, checked=False)
    r = await client.get(f"/applications/{app_.id}", headers=auth(tenant))
    assert r.json()["tenant"]["id"] == str(tenant.id) and r.json()["cover_letter"] == LETTER


async def test_unchecked_landlord_cannot_answer_and_learns_nothing(client):
    landlord, tenant, _, app_ = await _setup(client, checked=False)
    r = await client.patch(f"/applications/{app_.id}", headers=auth(landlord), json={"status": "approved"})
    assert r.status_code == 403
    assert tenant.email not in r.text
    async with client._sessionmaker() as s:
        assert (await s.get(Application, app_.id)).status == "pending"


@pytest.mark.parametrize("checked", [False, True])
@pytest.mark.parametrize("name", ["Asha Rao", None])
async def test_new_application_notice_names_the_applicant_only_to_a_checked_landlord(client, checked, name):
    sm = client._sessionmaker
    landlord = await _landlord(sm, checked)
    tenant = await make_user(sm, "tenant")
    async with sm() as s:
        (await s.get(User, tenant.id)).full_name = name
        await s.commit()
    prop = await make_property(sm, landlord, status="active")
    r = await client.post("/applications", json={"property_id": str(prop.id)}, headers=auth(tenant))
    assert r.status_code == 201, r.text
    bell = (await client.get("/notifications?language=en", headers=auth(landlord))).text
    assert f"{name if checked and name else 'Someone'} applied" in bell
    assert tenant.email not in bell


async def _open(client, landlord, prop, tenant_id):
    return await client.post("/conversations", headers=auth(landlord), json={
        "property_id": str(prop.id), "tenant_id": str(tenant_id), "initial_message": "Hello"})


@pytest.mark.parametrize("tie", ["application", "visit", "lease"])
async def test_landlord_can_write_to_someone_tied_to_the_property(client, tie):
    sm = client._sessionmaker
    landlord = await _landlord(sm, True)
    tenant = await make_user(sm, "tenant")
    prop = await make_property(sm, landlord, status="active")
    if tie == "application":
        await make_application(sm, tenant, prop)
    elif tie == "visit":
        slot = await make_slot(sm, prop, landlord)
        async with sm() as s:
            (await s.get(VisitSlot, slot.id)).tenant_id = tenant.id
            await s.commit()
    else:
        async with sm() as s:
            s.add(Lease(property_id=prop.id, landlord_id=landlord.id, tenant_id=tenant.id,
                        start_date=date(2027, 1, 1), rent_amount=900, deposit_amount=900,
                        charges_amount=0, lease_type="vide", status="generated"))
            await s.commit()
    r = await _open(client, landlord, prop, tenant.id)
    assert r.status_code == 200, r.text


async def test_unchecked_landlord_cannot_open_a_conversation(client):
    landlord, tenant, prop, _ = await _setup(client, checked=False)
    a = await _open(client, landlord, prop, tenant.id)
    b = await _open(client, landlord, prop, uuid.uuid4())
    assert a.status_code == b.status_code == 403
    assert a.json() == b.json()


async def test_stranger_and_unknown_id_get_the_same_answer(client):
    sm = client._sessionmaker
    landlord = await _landlord(sm, True)
    stranger = await make_user(sm, "tenant")
    prop = await make_property(sm, landlord, status="active")
    # Applied to another of the landlord's homes: still a stranger to this one.
    await make_application(sm, stranger, await make_property(sm, landlord, status="active"), status="approved")
    a = await _open(client, landlord, prop, stranger.id)
    b = await _open(client, landlord, prop, uuid.uuid4())
    assert a.status_code == b.status_code == 404
    assert a.json() == b.json()
