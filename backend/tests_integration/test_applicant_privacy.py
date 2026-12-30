"""Who may see what about an applicant.

Applicants are told their checks are shared only with landlords whose own
identity has been checked: an unchecked landlord sees that an application
exists, never who sent it. A landlord may write to, or make a lease for, only
someone tied to the property, and an unknown email gets the same answer as a
stranger's, so neither endpoint reveals who has an account.
"""
import asyncio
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
            assert row["tenant"]["email"] == tenant.email and row["cover_letter"] == LETTER
        else:
            assert row["tenant"] is None and row["cover_letter"] is None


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


async def _open(client, landlord, prop, email):
    return await client.post("/conversations", headers=auth(landlord), json={
        "property_id": str(prop.id), "tenant_email": email, "initial_message": "Hello"})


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
    r = await _open(client, landlord, prop, tenant.email)
    assert r.status_code == 200, r.text


async def test_unchecked_landlord_cannot_open_a_conversation(client):
    landlord, tenant, prop, _ = await _setup(client, checked=False)
    a = await _open(client, landlord, prop, tenant.email)
    b = await _open(client, landlord, prop, "nobody@test.com")
    assert a.status_code == b.status_code == 403
    assert a.json() == b.json()


async def _generate(client, landlord, prop, email):
    return await client.post(f"/visits/leases/generate?property_id={prop.id}", headers=auth(landlord), json={
        "tenant_email": email, "rent_amount": 800, "start_date": "2027-01-01", "lease_type": "vide"})


@pytest.mark.parametrize("call", [_open, _generate])
async def test_stranger_and_unknown_email_get_the_same_answer(client, call):
    sm = client._sessionmaker
    landlord = await _landlord(sm, True)
    stranger = await make_user(sm, "tenant")
    prop = await make_property(sm, landlord, status="active")
    # Applied to another of the landlord's homes: still a stranger to this one.
    await make_application(sm, stranger, await make_property(sm, landlord, status="active"), status="approved")
    a = await call(client, landlord, prop, stranger.email)
    b = await call(client, landlord, prop, f"nobody-{uuid.uuid4().hex[:6]}@test.com")
    assert a.status_code == b.status_code == 404
    assert a.json() == b.json()


@pytest.mark.parametrize("status", ["pending", "reviewing", "rejected", "withdrawn"])
async def test_no_visit_lease_without_an_approved_application(client, status):
    landlord, tenant, prop, _ = await _setup(client, checked=True, status=status)
    assert (await _generate(client, landlord, prop, tenant.email)).status_code == 404
    async with client._sessionmaker() as s:
        assert await s.scalar(select(func.count()).select_from(Lease)) == 0


async def test_visit_lease_closes_the_application(client):
    landlord, tenant, prop, app_ = await _setup(client, checked=True, status="approved")
    r = await _generate(client, landlord, prop, tenant.email)
    assert r.status_code == 200, r.text
    # As after /leases/create: no second lease, and no withdrawing beside a live one.
    assert (await _generate(client, landlord, prop, tenant.email)).status_code == 404
    assert (await client.delete(f"/applications/{app_.id}", headers=auth(tenant))).status_code == 409


async def test_withdraw_and_visit_lease_never_both_win(client):
    for _ in range(10):
        landlord, tenant, prop, app_ = await _setup(client, checked=True, status="approved")
        withdraw, lease = await asyncio.gather(
            client.delete(f"/applications/{app_.id}", headers=auth(tenant)),
            _generate(client, landlord, prop, tenant.email),
        )
        assert (withdraw.status_code, lease.status_code) in {(200, 404), (409, 200)}
