"""Someone who chose a daily or weekly summary gets one email instead of many."""

from datetime import datetime

import pytest

from app.models.notification import Notification
from app.models.user import User
from app.services.email import email_service
from app.services.notification_service import NotificationService
from app.services.notification_summary import send_summaries
from tests_integration.test_notifications import answer, change, later, outbox, rental  # noqa: F401

MONDAY, TUESDAY = datetime(2027, 1, 4, 7), datetime(2027, 1, 5, 7)


async def choose(sm, user, how, **more):
    await change(sm, User, user.id, contact_preferences={"language": "fr", "email_frequency": how, **more})


async def tell(sm, landlord, home="Studio Bouffay"):
    async with sm() as s:
        await NotificationService(s).notify_application_withdrawn(landlord.id, home)


async def run(sm, now):
    async with sm() as s:
        return await send_summaries(s, now)


@pytest.mark.asyncio
async def test_a_daily_summary_holds_everything_once(client, sessionmaker_, outbox):  # noqa: F811
    landlord, *_ = await rental(sessionmaker_)
    await choose(sessionmaker_, landlord, "daily")
    await tell(sessionmaker_, landlord, "Studio Bouffay")
    await tell(sessionmaker_, landlord, "T2 <b>Graslin</b>")
    assert outbox == []

    assert await run(sessionmaker_, TUESDAY) == 1
    [email] = outbox
    assert (email.to, email.subject) == (landlord.email, "Votre résumé Roomivo : 2 nouveautés")
    assert "Studio Bouffay" in email.text and "T2 <b>Graslin</b>" in email.text
    assert "<b>Graslin" not in email.html and "&lt;b&gt;Graslin" in email.html
    assert await run(sessionmaker_, TUESDAY) == 0
    assert len(outbox) == 1


@pytest.mark.asyncio
async def test_a_weekly_summary_waits_for_monday(client, sessionmaker_, outbox):  # noqa: F811
    landlord, *_ = await rental(sessionmaker_)
    await choose(sessionmaker_, landlord, "weekly", language="en")
    await tell(sessionmaker_, landlord)
    async with sessionmaker_() as s:
        for note in await s.scalars(Notification.__table__.select().with_only_columns(Notification.id)):
            (await s.get(Notification, note)).created_at = datetime(2027, 1, 3, 12)
        await s.commit()
    assert await run(sessionmaker_, TUESDAY) == 0
    assert await run(sessionmaker_, MONDAY) == 1
    assert outbox[0].subject == "Your Roomivo summary: 1 update"


@pytest.mark.asyncio
async def test_a_missed_monday_is_made_up_for(client, sessionmaker_, outbox):  # noqa: F811
    landlord, *_ = await rental(sessionmaker_)
    await choose(sessionmaker_, landlord, "weekly")
    await tell(sessionmaker_, landlord)
    assert await run(sessionmaker_, datetime(2027, 6, 2, 7)) == 1  # a Wednesday, long after


@pytest.mark.asyncio
async def test_what_cannot_wait_is_emailed_at_once(client, sessionmaker_, outbox):  # noqa: F811
    landlord, student, _, application = await rental(sessionmaker_)
    await choose(sessionmaker_, student, "weekly")
    await answer(client, landlord, application, "approved")
    assert [e.subject for e in outbox] == ["Votre candidature est acceptée"]
    assert await run(sessionmaker_, MONDAY) == 0


@pytest.mark.asyncio
async def test_what_was_read_or_refused_meanwhile_is_not_sent(client, sessionmaker_, outbox):  # noqa: F811
    landlord, *_ = await rental(sessionmaker_)
    await choose(sessionmaker_, landlord, "daily")
    await tell(sessionmaker_, landlord)
    async with sessionmaker_() as s:
        await NotificationService(s).mark_all_as_read(landlord.id)
    assert await run(sessionmaker_, TUESDAY) == 0

    await tell(sessionmaker_, landlord)
    await choose(sessionmaker_, landlord, "daily", email_notifications=False)
    assert await run(sessionmaker_, TUESDAY) == 0
    await choose(sessionmaker_, landlord, "daily")  # turned on again: the old news stays out
    assert await run(sessionmaker_, TUESDAY) == 0
    assert outbox == []


@pytest.mark.asyncio
async def test_a_summary_that_could_not_be_sent_is_tried_again(client, sessionmaker_, outbox, monkeypatch):  # noqa: F811
    landlord, *_ = await rental(sessionmaker_)
    await choose(sessionmaker_, landlord, "daily")
    await tell(sessionmaker_, landlord)
    working = email_service.send_email

    async def down(*args, **kwargs):
        return False
    monkeypatch.setattr(email_service, "send_email", down)
    assert await run(sessionmaker_, TUESDAY) == 0
    monkeypatch.setattr(email_service, "send_email", working)
    assert await run(sessionmaker_, TUESDAY) == 1
