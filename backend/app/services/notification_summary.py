"""
One email instead of many, for people who chose a daily or weekly summary.
Only news that can wait goes in: a visit, an accepted application, a lease, an
inventory or a reported problem is emailed at once whatever was chosen.
"""

from datetime import datetime, timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.notification import Notification
from app.models.user import User
from app.services.email import email_service
from app.services.notification_texts import language_of

CAN_WAIT = frozenset({
    "application_received", "application_withdrawn", "application_rejected", "listing_closed", "question", "message"})
MONDAY = 0


def _choice(user: User) -> dict:
    return user.contact_preferences or {}


def waits(user: User, kind: str) -> bool:
    return (kind in CAN_WAIT and _choice(user).get("email_notifications", True)
            and _choice(user).get("email_frequency") in ("daily", "weekly"))


async def send_summaries(db: AsyncSession, now: datetime) -> int:
    """Run once a day; `now` is UTC, without a time zone. Returns how many were sent."""
    waiting = Notification.waits_for_summary.is_(True)
    sent = 0
    for user_id in list(await db.scalars(select(Notification.user_id).where(waiting).distinct())):
        # Two servers may run this at once during a deploy: the second finds nothing.
        notes = list(await db.scalars(
            select(Notification).where(Notification.user_id == user_id, waiting)
            .order_by(Notification.created_at).with_for_update(skip_locked=True)))
        user = await db.get(User, user_id)
        if notes and await _settle(db, user, notes, now):
            sent += 1
        await db.commit()
    return sent


async def _settle(db: AsyncSession, user: User, notes: list[Notification], now: datetime) -> bool:
    from app.services.notification_service import NotificationService

    wanted = user.is_active and _choice(user).get("email_notifications", True)
    unread = [n for n in notes if not n.read] if wanted else []
    if unread:
        weekly = _choice(user).get("email_frequency") == "weekly"
        # A Monday can be missed, when the server was down.
        if weekly and now.weekday() != MONDAY and notes[0].created_at > now - timedelta(days=7):
            return False
        language = language_of(user)
        items = await NotificationService(db).texts_in(unread, language)
        if not await email_service.send_summary(str(user.email), items, language):
            return False  # tried again tomorrow
    for note in notes:
        note.waits_for_summary = False
    return bool(unread)
