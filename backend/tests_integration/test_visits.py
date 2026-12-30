"""Visits: a student asks for a time, the landlord confirms or declines, either can cancel."""
import uuid
from datetime import timedelta

import pytest
from sqlalchemy import select

from app.core.timeutils import utcnow
from app.models.content_report import ContentReport
from app.models.notification import Notification
from app.models.property import Property
from app.models.user import User
from app.models.visits_and_leases import VisitSlot
from app.services.listing_closure import cancel_visits
from app.services.listing_privacy import landlords_known_to, streets_open_to
from tests_integration.conftest import auth, make_property, make_slot, make_user


async def _set(sm, model, id_, **values):
    async with sm() as s:
        row = await s.get(model, id_)
        for name, value in values.items():
            setattr(row, name, value)
        await s.commit()


async def _get(sm, model, id_):
    async with sm() as s:
        return await s.get(model, id_)


async def _told(sm, user):
    async with sm() as s:
        rows = await s.scalars(select(Notification).where(Notification.user_id == user.id).order_by(Notification.created_at))
        return [(n.title, n.message, n.action_url) for n in rows]


async def _home(client, **slot):
    sm = client._sessionmaker
    landlord, student = await make_user(sm, "landlord"), await make_user(sm, "tenant")
    await _set(sm, User, landlord.id, identity_verified=True)
    prop = await make_property(sm, landlord)
    await _set(sm, Property, prop.id, status="active", property_type="apartment")
    s = await make_slot(sm, prop, landlord)
    if slot:
        await _set(sm, VisitSlot, s.id, **slot)
    return sm, landlord, student, prop, s


def _times(hours=24, minutes=30):
    start = utcnow() + timedelta(hours=hours)
    return {"start_time": start.isoformat(), "end_time": (start + timedelta(minutes=minutes)).isoformat()}


async def _mine(client, user, **params):
    r = await client.get("/visits/mine", headers=auth(user), params=params)
    assert r.status_code == 200, r.text
    return r.json()


@pytest.mark.parametrize("times", [
    _times(hours=-1),                 # already past
    _times(minutes=-10),              # ends before it starts
    _times(minutes=0),
    _times(minutes=60 * 24),          # a whole day
    _times(hours=24 * 400),           # more than a year away
])
async def test_an_impossible_time_is_refused(client, times):
    _, landlord, _, prop, _ = await _home(client)
    r = await client.post("/visits/slots", headers=auth(landlord), json=[{"property_id": str(prop.id), **times}])
    assert r.status_code == 422, r.text


async def test_the_same_time_cannot_be_offered_twice(client):
    _, landlord, _, prop, _ = await _home(client)
    slot = {"property_id": str(prop.id), **_times(hours=72)}
    assert (await client.post("/visits/slots", headers=auth(landlord), json=[slot])).status_code == 200
    assert (await client.post("/visits/slots", headers=auth(landlord), json=[slot])).status_code == 409
    other_room = {**slot, "room_index": 1, "room_label": "Chambre 2"}
    assert (await client.post("/visits/slots", headers=auth(landlord), json=[other_room])).status_code == 200


async def test_only_the_owner_offers_times(client):
    sm, _, student, prop, _ = await _home(client)
    r = await client.post("/visits/slots", headers=auth(student), json=[{"property_id": str(prop.id), **_times()}])
    assert r.status_code == 403


async def test_asking_tells_the_landlord_and_confirming_tells_the_student(client):
    sm, landlord, student, prop, slot = await _home(client)
    r = await client.post(f"/visits/book/{slot.id}", headers=auth(student))
    assert r.status_code == 200 and r.json()["confirmed"] is False
    [(title, message, url)] = await _told(sm, landlord)
    assert title == "Nouvelle demande de visite" and url == "/visits"
    assert prop.title in message and " à " in message

    [seen] = await _mine(client, landlord)
    assert seen["is_host"] and seen["is_booked"] and not seen["confirmed"]
    assert seen["visitor_name"]

    r = await client.post(f"/visits/slots/{slot.id}/confirm", headers=auth(landlord))
    assert r.status_code == 200 and r.json()["confirmed"] is True
    await client.post(f"/visits/slots/{slot.id}/confirm", headers=auth(landlord))  # a double click
    assert [t for t, _, _ in await _told(sm, student)] == ["Votre visite est confirmée"]


async def test_a_confirmed_visit_opens_the_address_and_cancelling_closes_it(client):
    sm, landlord, student, prop, slot = await _home(client)
    street = (await _get(sm, Property, prop.id)).address_line1

    async def shown():
        [visit] = await _mine(client, student)
        listing = (await client.get(f"/properties/{prop.id}", headers=auth(student))).json()
        assert (listing["address_line1"] == street) is bool(visit["address"])
        return visit["address"]

    await client.post(f"/visits/book/{slot.id}", headers=auth(student))
    assert await shown() is None
    await client.post(f"/visits/slots/{slot.id}/confirm", headers=auth(landlord))
    assert street in await shown()
    assert (await client.post(f"/visits/slots/{slot.id}/cancel", headers=auth(student))).status_code == 200
    assert (await client.get(f"/properties/{prop.id}", headers=auth(student))).json()["address_line1"] is None


async def test_a_video_link_is_there_once_confirmed_for_both_and_nobody_else(client):
    sm, landlord, student, prop, slot = await _home(client, is_video=True)
    stranger = await make_user(sm, "tenant")
    await client.post(f"/visits/book/{slot.id}", headers=auth(student))
    assert (await _mine(client, student))[0]["meeting_link"] is None
    await client.post(f"/visits/slots/{slot.id}/confirm", headers=auth(landlord))
    [theirs], [ours] = await _mine(client, student), await _mine(client, landlord)
    link = theirs["meeting_link"]
    assert link and link == ours["meeting_link"] and str(slot.id) not in link
    assert await _mine(client, stranger) == []
    assert (await client.get("/visits/mine")).status_code in (401, 403)
    assert link not in (await client.get(f"/visits/slots/{prop.id}")).text


async def test_a_visit_on_site_has_no_video_link(client):
    _, landlord, student, _, slot = await _home(client)
    await client.post(f"/visits/book/{slot.id}", headers=auth(student))
    await client.post(f"/visits/slots/{slot.id}/confirm", headers=auth(landlord))
    assert (await _mine(client, student))[0]["meeting_link"] is None


async def test_the_student_cancels_and_the_time_is_free_again(client):
    sm, landlord, student, prop, slot = await _home(client, is_video=True)
    await client.post(f"/visits/book/{slot.id}", headers=auth(student))
    await client.post(f"/visits/slots/{slot.id}/confirm", headers=auth(landlord))
    assert (await client.post(f"/visits/slots/{slot.id}/cancel", headers=auth(student))).status_code == 200
    row = await _get(sm, VisitSlot, slot.id)
    assert (row.is_booked, row.tenant_id, row.confirmed_at, row.meeting_link) == (False, None, None, None)
    assert [t for t, _, _ in await _told(sm, landlord)] == ["Nouvelle demande de visite", "Visite annulée"]
    assert await _mine(client, student) == []
    assert len((await client.get(f"/visits/slots/{prop.id}")).json()) == 1


async def test_the_landlord_declines_and_the_time_goes(client):
    sm, landlord, student, prop, slot = await _home(client)
    await client.post(f"/visits/book/{slot.id}", headers=auth(student))
    assert (await client.delete(f"/visits/slots/{slot.id}", headers=auth(landlord))).status_code == 204
    assert await _get(sm, VisitSlot, slot.id) is None
    [(title, _, url)] = await _told(sm, student)
    assert title == "Visite annulée" and url == f"/properties/{prop.id}"


async def test_a_free_time_is_removed_without_telling_anyone(client):
    sm, landlord, student, _, slot = await _home(client)
    assert (await client.delete(f"/visits/slots/{slot.id}", headers=auth(landlord))).status_code == 204
    assert await _told(sm, student) == [] and await _told(sm, landlord) == []


async def test_nobody_else_can_confirm_cancel_or_remove(client):
    sm, landlord, student, _, slot = await _home(client)
    stranger = await make_user(sm, "tenant")
    await client.post(f"/visits/book/{slot.id}", headers=auth(student))
    assert (await client.post(f"/visits/slots/{slot.id}/confirm", headers=auth(student))).status_code == 404
    assert (await client.delete(f"/visits/slots/{slot.id}", headers=auth(student))).status_code == 404
    for user in (stranger, landlord):
        assert (await client.post(f"/visits/slots/{slot.id}/cancel", headers=auth(user))).status_code == 404
    assert (await _get(sm, VisitSlot, slot.id)).tenant_id == student.id


async def test_a_free_time_cannot_be_confirmed(client):
    _, landlord, _, _, slot = await _home(client)
    assert (await client.post(f"/visits/slots/{slot.id}/confirm", headers=auth(landlord))).status_code == 409


async def test_what_cannot_be_booked(client):
    sm, landlord, student, prop, slot = await _home(client)
    assert (await client.post(f"/visits/book/{slot.id}", headers=auth(landlord))).status_code == 403
    assert (await client.post(f"/visits/book/{uuid.uuid4()}", headers=auth(student))).status_code == 404
    await _set(sm, VisitSlot, slot.id, start_time=utcnow() - timedelta(minutes=1))
    assert (await client.post(f"/visits/book/{slot.id}", headers=auth(student))).status_code == 409
    await _set(sm, VisitSlot, slot.id, start_time=utcnow() + timedelta(hours=5))
    await _set(sm, Property, prop.id, status="draft")
    assert (await client.post(f"/visits/book/{slot.id}", headers=auth(student))).status_code == 409
    assert (await client.get(f"/visits/slots/{prop.id}")).json() == []


async def test_one_visit_at_a_time_for_each_home(client):
    sm, landlord, student, prop, slot = await _home(client)
    second = await make_slot(sm, prop, landlord)
    assert (await client.post(f"/visits/book/{slot.id}", headers=auth(student))).status_code == 200
    r = await client.post(f"/visits/book/{second.id}", headers=auth(student))
    assert (r.status_code, r.json()["detail"]) == (409, "visit_already_asked")


async def test_a_visit_that_is_over_is_not_changed(client):
    sm, landlord, student, _, slot = await _home(client)
    await _set(sm, VisitSlot, slot.id, tenant_id=student.id, is_booked=True, confirmed_at=utcnow(),
               start_time=utcnow() - timedelta(hours=2), end_time=utcnow() - timedelta(hours=1))
    assert (await client.post(f"/visits/slots/{slot.id}/cancel", headers=auth(student))).status_code == 409
    assert (await client.delete(f"/visits/slots/{slot.id}", headers=auth(landlord))).status_code == 409
    assert await _mine(client, student) == []


async def test_a_landlord_sees_the_times_of_one_home(client):
    sm, landlord, _, prop, slot = await _home(client)
    other = await make_property(sm, landlord)
    await make_slot(sm, other, landlord)
    assert [v["id"] for v in await _mine(client, landlord, property_id=str(prop.id))] == [str(slot.id)]
    assert len(await _mine(client, landlord)) == 2


async def test_deleting_the_listing_cancels_its_visits(client):
    sm, landlord, student, prop, slot = await _home(client)
    await client.post(f"/visits/book/{slot.id}", headers=auth(student))
    assert (await client.delete(f"/properties/{prop.id}", headers=auth(landlord))).status_code == 204
    assert await _get(sm, VisitSlot, slot.id) is None
    assert [t for t, _, _ in await _told(sm, student)] == ["Visite annulée"]


async def test_deleting_an_account_cancels_its_visits(client):
    sm, landlord, student, prop, slot = await _home(client)
    await client.post(f"/visits/book/{slot.id}", headers=auth(student))
    r = await client.request("DELETE", "/gdpr/delete", headers=auth(student))
    assert r.status_code == 200, r.text
    row = await _get(sm, VisitSlot, slot.id)
    assert (row.is_booked, row.tenant_id) == (False, None)
    assert [t for t, _, _ in await _told(sm, landlord)] == ["Nouvelle demande de visite", "Visite annulée"]


async def test_a_landlord_deleting_their_account_cancels_the_visits(client):
    sm, landlord, student, prop, slot = await _home(client)
    title = prop.title
    await client.post(f"/visits/book/{slot.id}", headers=auth(student))
    assert (await client.delete("/gdpr/delete", headers=auth(landlord))).status_code == 200
    assert await _get(sm, VisitSlot, slot.id) is None
    [(heading, message, url)] = await _told(sm, student)
    assert heading == "Visite annulée" and title in message and url == "/visits"


async def test_a_home_that_is_let_keeps_only_the_new_tenants_visits(client):
    """The new tenant may still come for the keys; the others are told."""
    sm, landlord, student, prop, slot = await _home(client)
    tenant = await make_user(sm, "tenant")
    kept = await make_slot(sm, prop, landlord)
    free = await make_slot(sm, prop, landlord)
    await client.post(f"/visits/book/{slot.id}", headers=auth(student))
    await client.post(f"/visits/book/{kept.id}", headers=auth(tenant))
    async with sm() as s:
        visits = await cancel_visits(s, await s.get(Property, prop.id), keep_tenant_id=tenant.id)
        await s.commit()
    assert [v.tenant_id for v in visits] == [student.id]
    assert await _get(sm, VisitSlot, kept.id) and await _get(sm, VisitSlot, free.id) is None


async def test_an_unchecked_landlord_neither_confirms_nor_sees_who_asked(client):
    sm, landlord, student, _, slot = await _home(client)
    await _set(sm, User, landlord.id, identity_verified=False)
    await client.post(f"/visits/book/{slot.id}", headers=auth(student))
    assert (await _mine(client, landlord))[0]["visitor_name"] is None
    assert (await _told(sm, landlord))[0][1].startswith("Quelqu'un")
    assert (await client.post(f"/visits/slots/{slot.id}/confirm", headers=auth(landlord))).status_code == 403


async def test_a_listing_taken_offline_has_no_visits_confirmed(client):
    sm, landlord, student, prop, slot = await _home(client)
    await client.post(f"/visits/book/{slot.id}", headers=auth(student))
    await _set(sm, Property, prop.id, status="inactive")
    assert (await client.post(f"/visits/slots/{slot.id}/confirm", headers=auth(landlord))).status_code == 409


async def test_a_visit_opens_the_street_until_it_ends_and_never_the_surname(client):
    sm, landlord, student, prop, slot = await _home(client)
    await _set(sm, VisitSlot, slot.id, tenant_id=student.id, is_booked=True, confirmed_at=utcnow())
    async with sm() as s:
        assert await streets_open_to(s, student.id, [prop.id]) == {prop.id}
        assert await landlords_known_to(s, student.id, [prop.id]) == set()
    await _set(sm, VisitSlot, slot.id, start_time=utcnow() - timedelta(hours=2), end_time=utcnow() - timedelta(hours=1))
    async with sm() as s:
        assert await streets_open_to(s, student.id, [prop.id]) == set()


async def test_an_upheld_report_cancels_the_visits(client):
    sm, landlord, student, prop, slot = await _home(client)
    await client.post(f"/visits/book/{slot.id}", headers=auth(student))
    admin = await make_user(sm, "admin")
    async with sm() as s:
        report = ContentReport(property_id=prop.id, reason="scam", explanation="x" * 30, good_faith=True)
        s.add(report)
        await s.commit()
    r = await client.post(f"/reports/admin/{report.id}/decision", headers=auth(admin),
                          json={"decision": "upheld", "reason": "Asks for money first.", "ground": "terms"})
    assert r.status_code == 200, r.text
    assert await _get(sm, VisitSlot, slot.id) is None
    assert [t for t, _, _ in await _told(sm, student)] == ["Visite annulée"]
