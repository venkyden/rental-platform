"""One request for a visit and an application: saved together, told once, answered on one screen."""

import pytest
from sqlalchemy import func, select

from app.models.application import Application
from app.models.user import User
from app.models.visits_and_leases import VisitSlot
from tests_integration.conftest import auth, make_slot, make_user
from tests_integration.test_visits import _get, _home, _set, _told

pytestmark = pytest.mark.asyncio

BIO = "Étudiant en master à Nantes, calme, non-fumeur, je cherche pour un an."


async def _asked(client, **slot):
    sm, landlord, student, prop, time = await _home(client, **slot)
    await _set(sm, User, student.id, bio=BIO)
    return sm, landlord, student, prop, time


def _apply(client, student, prop, time):
    return client.post("/applications", headers=auth(student), json={
        "property_id": str(prop.id), "cover_letter": "Bonjour.", "visit_slot_id": str(time.id)})


async def _applications(sm):
    async with sm() as s:
        return await s.scalar(select(func.count(Application.id)))


async def test_the_landlord_is_told_once_and_answers_on_one_screen(client):
    sm, landlord, student, prop, time = await _asked(client)
    assert (await _apply(client, student, prop, time)).status_code == 201
    [(title, message, url)] = await _told(sm, landlord)
    assert title == "Nouvelle candidature, avec une demande de visite" and url == "/applications/received"
    assert prop.title in message and "{" not in message

    [received] = (await client.get("/applications/received", headers=auth(landlord))).json()
    assert received["visit"]["id"] == str(time.id) and not received["visit"]["confirmed"]
    assert (await client.post(f"/visits/slots/{time.id}/confirm", headers=auth(landlord))).status_code == 200
    [received] = (await client.get("/applications/received", headers=auth(landlord))).json()
    assert received["visit"]["confirmed"]


async def test_a_time_already_taken_leaves_no_application(client):
    sm, _, student, prop, time = await _asked(client)
    other = await make_user(sm, "tenant")
    await _set(sm, VisitSlot, time.id, is_booked=True, tenant_id=other.id)
    r = await _apply(client, student, prop, time)
    assert (r.status_code, r.json()["detail"]) == (409, "visit_time_taken")
    assert await _applications(sm) == 0


async def test_an_application_refused_leaves_the_time_free(client):
    sm, _, student, prop, time = await _asked(client)
    async with sm() as s:
        s.add(Application(tenant_id=student.id, property_id=prop.id, status="pending"))
        await s.commit()
    assert (await _apply(client, student, prop, time)).status_code == 409
    assert not (await _get(sm, VisitSlot, time.id)).is_booked


async def test_a_time_of_another_home_is_refused(client):
    sm, _, student, prop, _ = await _asked(client)
    _, landlord, _, elsewhere, _ = await _home(client)
    r = await _apply(client, student, prop, await make_slot(sm, elsewhere, landlord))
    assert r.status_code == 404 and await _applications(sm) == 0


async def test_a_visit_of_someone_who_did_not_apply_is_not_shown_with_an_application(client):
    sm, landlord, student, prop, time = await _asked(client)
    other = await make_user(sm, "tenant")
    await client.post(f"/visits/book/{time.id}", headers=auth(other))
    async with sm() as s:
        s.add(Application(tenant_id=student.id, property_id=prop.id, status="pending"))
        await s.commit()
    [received] = (await client.get("/applications/received", headers=auth(landlord))).json()
    assert received["visit"] is None


@pytest.mark.parametrize("who", ["landlord", "student"])
async def test_the_visit_ends_with_the_application(client, who):
    sm, landlord, student, prop, time = await _asked(client)
    applied = (await _apply(client, student, prop, time)).json()
    await client.post(f"/visits/slots/{time.id}/confirm", headers=auth(landlord))
    url = f"/applications/{applied['id']}"
    if who == "landlord":
        r = await client.patch(url, headers=auth(landlord), json={"status": "rejected"})
    else:
        r = await client.delete(url, headers=auth(student))
    assert r.status_code == 200, r.text
    slot = await _get(sm, VisitSlot, time.id)
    assert (slot.is_booked, slot.tenant_id, slot.confirmed_at) == (False, None, None)
    told = [title for title, _, _ in await _told(sm, student if who == "landlord" else landlord)]
    assert told[-1] == "Visite annulée"


async def test_accepting_an_applicant_keeps_their_visit(client):
    sm, landlord, student, prop, time = await _asked(client)
    applied = (await _apply(client, student, prop, time)).json()
    r = await client.patch(f"/applications/{applied['id']}", headers=auth(landlord), json={"status": "approved"})
    assert r.status_code == 200 and (await _get(sm, VisitSlot, time.id)).tenant_id == student.id
