"""
Who is told what, in which language: the bell, the notifications page and the
email share one text per event. Nothing is sent: emails land in `outbox`.
"""

from types import SimpleNamespace

import pytest
from sqlalchemy import select

from app.core.config import settings
from app.models.messages import Message
from app.models.notification import Notification
from app.models.property import Property
from app.models.user import User
from app.services.email import email_service
from app.workers import tasks
from tests_integration.conftest import auth, make_application, make_property, make_user


@pytest.fixture(autouse=True)
def outbox(monkeypatch):
    sent = []

    async def _send_email(to_email, subject, html_content, text_content=None):
        sent.append(SimpleNamespace(to=to_email, subject=subject, html=html_content, text=text_content))
        return True

    monkeypatch.setattr(email_service, "send_email", _send_email)
    return sent


@pytest.fixture(autouse=True)
def later(monkeypatch):
    """Messages whose email was put off, instead of a queue."""
    queued = []
    monkeypatch.setattr(tasks.email_unread_message_task, "apply_async",
                        lambda args, **options: queued.append((args[0], options)))
    return queued


async def change(sm, model, row_id, **values):
    async with sm() as s:
        row = await s.get(model, row_id)
        for key, value in values.items():
            setattr(row, key, value)
        await s.commit()


async def rental(sm, title="Studio Bouffay", language=None):
    """A checked landlord, a student who applied, and the home."""
    landlord, student = await make_user(sm, "landlord"), await make_user(sm, "tenant")
    await change(sm, User, landlord.id, identity_verified=True, full_name="Priya Sharma")
    await change(sm, User, student.id, full_name="Arjun Mehta",
                 contact_preferences={"language": language} if language else None)
    prop = await make_property(sm, landlord, status="active")
    await change(sm, Property, prop.id, title=title)
    application = await make_application(sm, student, prop)
    return landlord, student, prop, application


async def answer(client, landlord, application, status):
    r = await client.patch(f"/applications/{application.id}", json={"status": status}, headers=auth(landlord))
    assert r.status_code == 200, r.text


async def listed(client, user, **params):
    r = await client.get("/notifications", params=params, headers=auth(user))
    assert r.status_code == 200, r.text
    return r.json()


@pytest.mark.asyncio
@pytest.mark.parametrize("language, status, subject", [
    (None, "approved", "Votre candidature est acceptée"),
    ("fr", "rejected", "Votre candidature n'a pas été retenue"),
    ("en", "approved", "Your application was accepted"),
    ("en", "rejected", "Your application was not accepted"),
])
async def test_a_student_is_emailed_the_landlords_answer(client, sessionmaker_, outbox, language, status, subject):
    landlord, student, _, application = await rental(sessionmaker_, language=language)
    await answer(client, landlord, application, status)

    [email] = outbox
    assert (email.to, email.subject) == (student.email, subject)
    assert "Studio Bouffay" in email.text
    assert f"{settings.FRONTEND_URL}/applications" in email.html
    [note] = await listed(client, student)
    assert note["title"] == subject


@pytest.mark.asyncio
async def test_the_same_answer_twice_is_told_once(client, sessionmaker_, outbox):
    landlord, student, _, application = await rental(sessionmaker_)
    await answer(client, landlord, application, "approved")
    await answer(client, landlord, application, "approved")
    assert len(outbox) == 1
    assert len(await listed(client, student)) == 1


@pytest.mark.asyncio
async def test_being_under_review_stays_in_the_app(client, sessionmaker_, outbox):
    landlord, student, _, application = await rental(sessionmaker_)
    await answer(client, landlord, application, "reviewing")
    assert outbox == []
    assert len(await listed(client, student)) == 1


@pytest.mark.asyncio
async def test_a_student_who_turned_emails_off_gets_none(client, sessionmaker_, outbox):
    landlord, student, _, application = await rental(sessionmaker_)
    await change(sessionmaker_, User, student.id, contact_preferences={"email_notifications": False})
    await answer(client, landlord, application, "approved")
    assert outbox == []
    assert len(await listed(client, student)) == 1


@pytest.mark.asyncio
async def test_what_people_typed_is_text_in_the_email(client, sessionmaker_, outbox):
    landlord, _, _, application = await rental(sessionmaker_, title="Studio <a href='x'>{name}</a>")
    await answer(client, landlord, application, "approved")
    assert "<a href='x'>" not in outbox[0].html
    assert "Studio &lt;a href" in outbox[0].html
    assert "{name}" in outbox[0].text


@pytest.mark.asyncio
async def test_a_notification_reads_in_the_language_on_screen(client, sessionmaker_):
    landlord, student, _, application = await rental(sessionmaker_, language="fr")
    await answer(client, landlord, application, "approved")
    [note] = await listed(client, student, language="en")
    assert note["title"] == "Your application was accepted"
    assert "Studio Bouffay" in note["message"]
    assert note["created_at"].endswith(("Z", "+00:00"))  # an hour out in France otherwise


@pytest.mark.asyncio
async def test_an_older_notification_keeps_its_text(client, sessionmaker_):
    student = await make_user(sessionmaker_, "tenant")
    async with sessionmaker_() as s:
        s.add(Notification(user_id=student.id, type="application", title="Application Approved", message="Old text"))
        await s.commit()
    [note] = await listed(client, student, language="fr")
    assert (note["title"], note["message"]) == ("Application Approved", "Old text")


@pytest.mark.asyncio
async def test_withdrawing_and_deleting_a_listing_are_told_by_email(client, sessionmaker_, outbox):
    landlord, student, prop, application = await rental(sessionmaker_)
    r = await client.delete(f"/applications/{application.id}", headers=auth(student))
    assert r.status_code == 200, r.text
    other = await make_user(sessionmaker_, "tenant")
    await make_application(sessionmaker_, other, prop)
    r = await client.delete(f"/properties/{prop.id}", headers=auth(landlord))
    assert r.status_code in (200, 204), r.text
    assert [(e.to, e.subject) for e in outbox] == [
        (landlord.email, "Candidature retirée"), (other.email, "Ce logement n'est plus disponible")]


async def chat(client, sm):
    landlord, student, prop, _ = await rental(sm)
    r = await client.post("/conversations", headers=auth(landlord), json={
        "property_id": str(prop.id), "tenant_email": student.email, "initial_message": "Bonjour Arjun"})
    assert r.status_code == 200, r.text
    return landlord, student, r.json()["id"]


async def write(client, sender, conversation, text="Bonjour"):
    r = await client.post(f"/conversations/{conversation}/messages", json={"content": text}, headers=auth(sender))
    assert r.status_code == 200, r.text
    return r.json()


async def read(client, reader, conversation):
    r = await client.post(f"/conversations/{conversation}/read", headers=auth(reader))
    assert r.status_code == 200, r.text


async def run_later(sm, message_id):
    from app.services.notification_service import NotificationService

    async with sm() as s:
        await NotificationService(s).email_unread_message(message_id)


@pytest.mark.asyncio
async def test_messages_waiting_to_be_read_are_told_once(client, sessionmaker_, outbox, later):
    landlord, student, conversation = await chat(client, sessionmaker_)
    for _ in range(3):
        await write(client, landlord, conversation)
    [note] = await listed(client, student)
    assert note["message"].startswith("Priya vous a écrit")
    assert note["action_url"] == f"/inbox?conversation={conversation}"
    [(message_id, options)] = later
    assert options["countdown"] == 600
    assert outbox == []

    await run_later(sessionmaker_, message_id)
    [email] = outbox
    assert email.to == student.email
    assert "Sharma" not in email.text and "Bonjour Arjun" not in email.text


@pytest.mark.asyncio
async def test_a_message_already_read_is_not_emailed(client, sessionmaker_, outbox, later):
    landlord, student, conversation = await chat(client, sessionmaker_)
    await read(client, student, conversation)
    await run_later(sessionmaker_, later[0][0])
    assert outbox == []
    assert (await listed(client, student))[0]["read"] is True


@pytest.mark.asyncio
async def test_a_new_message_brings_the_same_notification_back(client, sessionmaker_, later):
    landlord, student, conversation = await chat(client, sessionmaker_)
    await read(client, student, conversation)
    sent = await write(client, landlord, conversation)
    assert sent["created_at"].endswith(("Z", "+00:00"))
    [note] = await listed(client, student)
    assert note["read"] is False
    assert len(later) == 2


@pytest.mark.asyncio
async def test_a_queue_that_is_down_does_not_stop_the_message(client, sessionmaker_, monkeypatch):
    landlord, student, conversation = await chat(client, sessionmaker_)
    await read(client, student, conversation)

    def down(*_, **__):
        raise ConnectionError("no broker")

    monkeypatch.setattr(tasks.email_unread_message_task, "apply_async", down)
    await write(client, landlord, conversation)
    async with sessionmaker_() as s:
        assert len((await s.execute(select(Message))).scalars().all()) == 2


@pytest.mark.asyncio
async def test_saving_one_preference_keeps_the_others(client, sessionmaker_):
    student = await make_user(sessionmaker_, "tenant")
    for given in ({"language": "en"}, {"email_notifications": False, "unknown": "x"}):
        r = await client.patch("/auth/me/preferences", json={"contact_preferences": given}, headers=auth(student))
        assert r.status_code == 200, r.text
    saved = r.json()["contact_preferences"]
    assert (saved["language"], saved["email_notifications"]) == ("en", False)
    assert "unknown" not in saved


@pytest.mark.asyncio
async def test_withdrawing_twice_is_told_once(client, sessionmaker_, outbox):
    _, student, _, application = await rental(sessionmaker_)
    for _ in range(2):
        r = await client.delete(f"/applications/{application.id}", headers=auth(student))
        assert r.status_code == 200, r.text
    assert len(outbox) == 1


@pytest.mark.asyncio
async def test_a_deleted_account_is_named_nowhere(client, sessionmaker_, outbox):
    landlord, _, prop, _ = await rental(sessionmaker_)
    student = await make_user(sessionmaker_, "tenant")
    await change(sessionmaker_, User, student.id, full_name="Arjun Mehta")
    r = await client.post("/applications", json={"property_id": str(prop.id)}, headers=auth(student))
    assert r.status_code == 201, r.text
    r = await client.post(f"/properties/{prop.id}/questions", headers=auth(student),
                          json={"question": "Is there a dishwasher in the kitchen?"})
    assert r.status_code == 201, r.text
    assert "dishwasher" in outbox[-1].text
    assert "Arjun Mehta a postulé" in str(await listed(client, landlord))

    r = await client.delete("/gdpr/delete", headers=auth(student))
    assert r.status_code in (200, 204), r.text
    assert "Quelqu'un a postulé" in str(await listed(client, landlord))
    async with sessionmaker_() as s:
        for note in (await s.execute(select(Notification))).scalars():
            kept = f"{note.title} {note.message} {note.extra_data}"
            assert not any(word in kept for word in ("Arjun", "Mehta", "dishwasher")), kept
