"""
A home's street address is private until the landlord accepts the student. Until then everyone but the owner gets the city, the
postcode and an approximate position; names in messages follow the same idea.
"""

import datetime as dt
import uuid

import pytest

from app.models.application import Application
from app.models.messages import Conversation, Message
from app.models.property import Property
from app.models.user import User
from app.models.visits_and_leases import VisitSlot
from tests_integration.conftest import auth, make_property, make_user

STREET = "17 rue des Tests"


async def _home(sm, **landlord_fields):
    landlord = await make_user(sm, role="landlord")
    prop = await make_property(sm, landlord, status="active")
    async with sm() as s:
        row = await s.get(Property, prop.id)
        row.address_line1, row.address_line2 = STREET, "Bâtiment Z"
        row.property_type, row.country = "studio", "France"
        row.description = f"Studio au {STREET}"
        row.title = f"Studio {STREET}"
        row.ownership_verified = True
        row.ownership_data = {"extracted_data": {"owner_name": "Anil Sharma"}, "dpe_class": "C"}
        row.room_details, row.custom_amenities = [{"description": STREET}], [STREET]
        row.charges_description = row.complement_de_loyer_justification = STREET
        row.latitude, row.longitude = 47.218371, -1.553621
        row.public_transport = ["📋 Routes: 1, 2", "🚋 Commerce — 123m", "🚋 Bouffay - 1.2 km"]
        row.nearby_landmarks = ["🏛 Mairie — 47m"]
        owner = await s.get(User, landlord.id)
        owner.full_name, owner.first_name = "Anil Sharma", "Anil"
        for k, v in landlord_fields.items():
            setattr(owner, k, v)
        await s.commit()
    return landlord, prop


async def _add(sm, row):
    async with sm() as s:
        s.add(row)
        await s.commit()


async def _student(sm):
    student = await make_user(sm, role="tenant")
    async with sm() as s:
        row = await s.get(User, student.id)
        row.full_name, row.first_name = "Priya Mehta", "Priya"
        await s.commit()
    return student


async def _talk(sm, prop, landlord, student):
    conv = Conversation(id=uuid.uuid4(), property_id=prop.id, landlord_id=landlord.id, tenant_id=student.id,
                        subject="Question", status="active", unread_count_landlord=0, unread_count_tenant=0)
    await _add(sm, conv)
    await _add(sm, Message(conversation_id=conv.id, sender_id=student.id, content="Bonjour", message_type="text"))
    await _add(sm, Message(conversation_id=conv.id, sender_id=landlord.id, content="Bonjour", message_type="text"))
    return conv


def _hidden(body: dict):
    assert body["address_line1"] is None and body["address_line2"] is None
    assert (float(body["latitude"]), float(body["longitude"])) == (47.22, -1.55)
    assert body["city"] and body["postal_code"]
    # Distances to known places, or their order, would give the position away again.
    assert body["public_transport"] == ["📋 Routes: 1, 2", "🚋 Bouffay", "🚋 Commerce"]
    assert body["nearby_landmarks"] == ["🏛 Mairie"]


@pytest.mark.asyncio
async def test_strangers_never_receive_the_street(client, sessionmaker_):
    _, prop = await _home(sessionmaker_)
    student = await _student(sessionmaker_)
    for headers in ({}, auth(student)):
        r = await client.get(f"/properties/{prop.id}", headers=headers)
        _hidden(r.json())
        [listed] = (await client.get("/properties", headers=headers)).json()
        _hidden(listed)
        assert "Bâtiment" not in r.text

    await client.post(f"/properties/{prop.id}/save", headers=auth(student))
    [saved] = (await client.get("/properties/wishlist", headers=auth(student))).json()
    _hidden(saved)


@pytest.mark.asyncio
async def test_search_does_not_confirm_a_street(client, sessionmaker_):
    _, prop = await _home(sessionmaker_)
    assert (await client.get("/properties", params={"city": "rue des Tests"})).json() == []
    assert len((await client.get("/properties", params={"city": prop.city})).json()) == 1


@pytest.mark.asyncio
async def test_the_owner_keeps_the_full_address(client, sessionmaker_):
    landlord, prop = await _home(sessionmaker_)
    one = (await client.get(f"/properties/{prop.id}", headers=auth(landlord))).json()
    [mine] = (await client.get("/properties", params={"landlord_id": str(landlord.id)}, headers=auth(landlord))).json()
    for body in (one, mine):
        assert body["address_line1"] == STREET
        assert float(body["latitude"]) == pytest.approx(47.218371)
        assert body["nearby_landmarks"] == ["🏛 Mairie — 47m"]


@pytest.mark.asyncio
@pytest.mark.parametrize("status,visible", [
    ("pending", False), ("approved", True), ("rejected", False), ("withdrawn", False), ("closed", False)])
async def test_an_application_opens_the_address_only_once_accepted(client, sessionmaker_, status, visible):
    landlord, prop = await _home(sessionmaker_)
    student = await _student(sessionmaker_)
    app = Application(id=uuid.uuid4(), tenant_id=student.id, property_id=prop.id, status=status)
    await _add(sessionmaker_, app)
    await _talk(sessionmaker_, prop, landlord, student)

    detail = (await client.get(f"/properties/{prop.id}", headers=auth(student))).json()
    assert (detail["address_line1"] == STREET) is visible
    [mine] = (await client.get("/applications/me", headers=auth(student))).json()
    single = (await client.get(f"/applications/{app.id}", headers=auth(student))).json()
    for body in (mine, single):
        assert (body["property"]["address_line1"] == STREET) is visible
    [conv] = (await client.get("/inbox", headers=auth(student))).json()
    assert (STREET in conv["property_address"]) is visible
    assert prop.city in conv["property_address"]


@pytest.mark.asyncio
async def test_booking_a_visit_is_not_enough(client, sessionmaker_):
    landlord, prop = await _home(sessionmaker_)
    """Students book by themselves: the landlord has not agreed to anything yet."""
    visitor = await _student(sessionmaker_)
    await _talk(sessionmaker_, prop, landlord, visitor)
    start = dt.datetime.now(dt.timezone.utc) + dt.timedelta(days=2)
    await _add(sessionmaker_, VisitSlot(
        id=uuid.uuid4(), property_id=prop.id, landlord_id=landlord.id, tenant_id=visitor.id,
        start_time=start, end_time=start + dt.timedelta(minutes=30), is_booked=True))
    _hidden((await client.get(f"/properties/{prop.id}", headers=auth(visitor))).json())
    [conv] = (await client.get("/inbox", headers=auth(visitor))).json()
    assert (conv["property_address"], conv["other_party_name"]) == (prop.city, "Anil")


@pytest.mark.asyncio
async def test_a_first_question_shares_given_names_only(client, sessionmaker_):
    landlord, prop = await _home(sessionmaker_)  # identity not checked
    student = await _student(sessionmaker_)
    conv = await _talk(sessionmaker_, prop, landlord, student)

    for viewer, other in ((student, "Anil"), (landlord, "Priya")):
        inbox = await client.get("/inbox", headers=auth(viewer))
        thread = await client.get(f"/conversations/{conv.id}", headers=auth(viewer))
        assert inbox.json()[0]["other_party_name"] == other
        assert other in {m["sender_name"] for m in thread.json()["messages"]}
        hidden = "Sharma" if viewer is student else "Mehta"
        assert hidden not in inbox.text and hidden not in thread.text
    assert STREET in (await client.get("/inbox", headers=auth(landlord))).json()[0]["property_address"]


@pytest.mark.asyncio
async def test_a_checked_landlord_sees_the_applicants_full_name(client, sessionmaker_):
    landlord, prop = await _home(sessionmaker_, identity_verified=True)
    student = await _student(sessionmaker_)
    await _talk(sessionmaker_, prop, landlord, student)
    [conv] = (await client.get("/inbox", headers=auth(landlord))).json()
    assert conv["other_party_name"] == "Priya Mehta"


@pytest.mark.asyncio
async def test_a_name_that_cannot_be_split_is_left_out(client, sessionmaker_):
    landlord, prop = await _home(sessionmaker_, full_name="SHARMA Anil", first_name=None)
    student = await _student(sessionmaker_)
    conv = await _talk(sessionmaker_, prop, landlord, student)
    [row] = (await client.get("/inbox", headers=auth(student))).json()
    assert row["other_party_name"] is None
    assert (await client.get(f"/conversations/{conv.id}", headers=auth(student))).json()["landlord_name"] is None


@pytest.mark.asyncio
async def test_deleting_the_account_erases_the_address(client, sessionmaker_):
    landlord, prop = await _home(sessionmaker_)
    student = await _student(sessionmaker_)
    await _talk(sessionmaker_, prop, landlord, student)
    assert (await client.delete("/gdpr/delete", headers=auth(landlord))).status_code == 200
    async with sessionmaker_() as s:
        row = await s.get(Property, prop.id)
        assert STREET not in row.address_line1
        assert (row.address_line2, row.latitude, row.longitude) == (None, None, None)
        assert (row.description, row.public_transport, row.nearby_landmarks) == (None, None, None)
        assert STREET not in row.title
        assert (row.ownership_verified, row.ownership_data) == (False, None)
        assert (row.room_details, row.charges_description, row.custom_amenities, row.flatmates,
                row.walkthrough_answers, row.complement_de_loyer_justification) == (None,) * 6
    [conv] = (await client.get("/inbox", headers=auth(student))).json()
    assert conv["other_party_name"] == "[Deleted User]"
    assert "rue" not in conv["property_address"]
