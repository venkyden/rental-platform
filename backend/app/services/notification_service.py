"""
Notification service for creating and sending notifications.
Respects user contact preferences and verification status.
"""

import json
import logging
import re
from datetime import datetime
from app.core.config import settings
from app.core.timeutils import naive_utcnow
from typing import List, Optional
from uuid import UUID

from sqlalchemy import delete, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.messages import Conversation, Message
from app.models.notification import Notification, NotificationType
from app.models.user import User
from app.services.email import email_service
from app.services.notification_delivery import NotificationDelivery
from app.services.listing_privacy import ERASED_USER, name_shown
from app.services.notification_summary import waits
from app.services.notification_texts import DEFAULT_LANGUAGE, KINDS, language_of, text_of

UNREAD_MESSAGE_EMAIL_DELAY = 600  # seconds: time to read a message before an email about it

logger = logging.getLogger(__name__)

_UUID = r"[0-9a-fA-F-]{36}"


def current_link(action_url: Optional[str], is_landlord: bool) -> Optional[str]:
    """Correct a stored link that pointed at a page that never existed.

    Notifications created before 2026-12 linked to /profile/verification,
    /messages/{id}, /visits/{id} and /applications/{id}, all 404s. New ones
    use real pages; this keeps the stored ones working when read.
    """
    if not action_url:
        return action_url
    if action_url == "/profile/verification":
        return "/verification"
    if m := re.fullmatch(rf"/messages/({_UUID})", action_url):
        return f"/inbox?conversation={m.group(1)}"
    if re.fullmatch(rf"/visits/{_UUID}", action_url):
        return "/dashboard"
    if re.fullmatch(rf"/applications/{_UUID}", action_url):
        return "/applications/received" if is_landlord else "/applications"
    return action_url


def _facts(notification: Notification) -> dict:
    """What the text is made from; empty for a notification that only has its text."""
    facts = json.loads(notification.extra_data) if notification.extra_data else {}
    return facts if facts.get("kind") in KINDS else {}


def _name(person: Optional[User], in_full: bool) -> Optional[str]:
    name = name_shown(person, in_full)
    return None if name == ERASED_USER else name


class NotificationService:
    """
    Service for managing notifications.

    Privacy rules:
    - Contact info (phone, email) only shared after BOTH parties verified
    - In-app notifications always work
    - Email/SMS notifications respect user preferences
    """

    def __init__(self, db: AsyncSession):
        self.db = db

    async def create_notification(
        self,
        user_id: UUID,
        notification_type: str,
        title: str,
        message: str,
        action_url: Optional[str] = None,
        extra_data: Optional[str] = None,
    ) -> Notification:
        """Create an in-app notification"""
        notification = Notification(
            user_id=user_id,
            type=notification_type,
            title=title,
            message=message,
            action_url=action_url,
            extra_data=extra_data,
        )
        self.db.add(notification)
        await self.db.commit()
        await self.db.refresh(notification)
        return notification

    async def _tell(self, user_id: UUID, kind: str, action_url: str,
                    notification_type: NotificationType, email: bool = True,
                    person: Optional[User] = None, in_full: bool = True, quote: str = "", **facts) -> None:
        """Tell someone in the app and, unless `email` is False, by the channels they chose.

        The name of the `person` it is about is looked up when it is read, never kept
        here: deleting an account erases it from other people's notifications too.
        A `quote` goes in the email only.
        """
        user = await self.db.get(User, user_id)
        if user is None:
            return
        title, message = text_of(kind, language_of(user), facts)  # no name
        note = await self.create_notification(
            user_id=user_id,
            notification_type=notification_type.value,
            title=title,
            message=message,
            action_url=action_url,
            extra_data=json.dumps({
                "kind": kind, **facts, **({"person": str(person.id), "in_full": in_full} if person else {})}),
        )
        if email and waits(user, kind):
            await self._keep_for_summary(note)
        elif email:
            title, message = text_of(kind, language_of(user), {**facts, "name": _name(person, in_full)})
            message = f"{message}\n\n{quote}" if quote else message
            await self._send_via_preferred_channels(
                user_id=user_id, subject=title, message=message, action_url=action_url)

    async def _keep_for_summary(self, note: Notification) -> None:
        note.waits_for_summary = True
        await self.db.commit()

    async def texts_in(self, notifications: List[Notification], language: Optional[str]) -> List[tuple[str, str]]:
        """(title, message) of each; an older one, stored as text only, keeps its text."""
        known = [_facts(n) for n in notifications]
        ids = {UUID(f["person"]) for f in known if "person" in f}
        people = {str(u.id): u for u in await self.db.scalars(select(User).where(User.id.in_(ids)))} if ids else {}
        return [
            text_of(f["kind"], language or DEFAULT_LANGUAGE,
                    {**f, "name": _name(people.get(f.get("person")), f.get("in_full", False))})
            if f else (n.title, n.message)
            for n, f in zip(notifications, known)
        ]

    async def _send_via_preferred_channels(
        self, user_id: UUID, subject: str, message: str, action_url: str
    ):
        """Email, and WhatsApp or SMS, as the person chose. Nothing to a closed account."""
        user = await self.db.get(User, user_id)
        if user is None or not user.is_active:
            return
        prefs = user.contact_preferences or {}
        if prefs.get("email_notifications", True):
            await email_service.send_notification(
                user.email, subject, message, action_url, language_of(user))
        if user.phone and prefs.get("sms_notifications", False):
            delivery = NotificationDelivery()
            # WhatsApp first: cheaper and richer than SMS.
            if not await delivery.send_whatsapp(
                to=user.phone, message=f"{message}\n\n{settings.FRONTEND_URL}{action_url}"
            ):
                await delivery.send_sms(to=user.phone, message=message[:140])

    async def notify_application_received(
        self,
        landlord_id: UUID,
        tenant: Optional[User],
        property_title: str,
        visit_start: Optional[datetime] = None,
    ):
        """`tenant` is None when the landlord may not see who applied yet. One message
        when a visit is asked for in the same request; that one never waits for a summary."""
        kind, facts = ("application_with_visit", {"start": visit_start.isoformat()}) if visit_start else (
            "application_received", {})
        await self._tell(landlord_id, kind, "/applications/received",
                         NotificationType.APPLICATION, person=tenant, home=property_title, **facts)

    async def notify_application_status_changed(self, tenant_id: UUID, property_title: str, new_status: str):
        """The landlord's answer goes by email too; that they are looking stays in the app."""
        await self._tell(tenant_id, f"application_{new_status}", "/applications", NotificationType.APPLICATION,
                         email=new_status != "reviewing", home=property_title)

    async def notify_application_withdrawn(self, landlord_id: UUID, property_title: str):
        await self._tell(landlord_id, "application_withdrawn", "/applications/received",
                         NotificationType.APPLICATION, home=property_title)

    async def notify_listing_closed(self, tenant_id: UUID, property_title: str):
        """Tell an applicant the home was let or its listing deleted."""
        await self._tell(tenant_id, "listing_closed", "/applications",
                         NotificationType.APPLICATION, home=property_title)

    async def notify_question(self, landlord_id: UUID, property_title: str, question: str, conversation_id: UUID):
        await self._tell(landlord_id, "question", f"/inbox?conversation={conversation_id}",
                         NotificationType.MESSAGE, home=property_title, quote=question)

    async def notify_new_message(
        self, recipient_id: UUID, sender: User, property_title: str,
        conversation_id: UUID, message_id: UUID,
    ):
        """One notification per conversation, brought back by each new message. The email
        waits: it goes only if the message is still unread by then. The given name at
        most: either side may not know the other's surname yet."""
        action_url = f"/inbox?conversation={conversation_id}"
        await self.db.execute(delete(Notification).where(
            Notification.user_id == recipient_id,
            Notification.type == NotificationType.MESSAGE.value,
            Notification.action_url == action_url,
        ))
        await self._tell(recipient_id, "message", action_url, NotificationType.MESSAGE,
                         email=False, person=sender, in_full=False, home=property_title)
        from app.workers.tasks import email_unread_message_task

        email_unread_message_task.apply_async(
            args=[str(message_id)], countdown=UNREAD_MESSAGE_EMAIL_DELAY, retry=False)

    async def email_unread_message(self, message_id: str) -> bool:
        message = await self.db.get(Message, UUID(message_id))
        if message is None or message.is_read:
            return False
        conv = await self.db.get(Conversation, message.conversation_id)
        recipient_id = conv.tenant_id if message.sender_id == conv.landlord_id else conv.landlord_id
        action_url = f"/inbox?conversation={conv.id}"
        note = await self.db.scalar(select(Notification).where(
            Notification.user_id == recipient_id,
            Notification.type == NotificationType.MESSAGE.value,
            Notification.action_url == action_url,
        ).order_by(Notification.created_at.desc()).limit(1))
        if note is None:
            return False
        recipient = await self.db.get(User, recipient_id)
        if waits(recipient, "message"):
            await self._keep_for_summary(note)
            return False
        [(title, text)] = await self.texts_in([note], language_of(recipient))
        await self._send_via_preferred_channels(
            user_id=recipient_id, subject=title, message=text, action_url=action_url)
        return True

    async def mark_conversation_read(self, user_id: UUID, conversation_id: UUID) -> None:
        """Reading a conversation reads its notification. The caller commits."""
        await self.db.execute(
            update(Notification)
            .where(Notification.user_id == user_id)
            .where(Notification.action_url == f"/inbox?conversation={conversation_id}")
            .where(Notification.read == False)
            .values(read=True, read_at=naive_utcnow())
        )

    async def notify_dispute_created(
        self, recipient_id: UUID, reporter: User, title: str, dispute_id: UUID
    ):
        """Notify party about a new incident report/dispute"""
        await self._tell(recipient_id, "dispute_created", f"/disputes/{dispute_id}",
                         NotificationType.DISPUTE, person=reporter, subject=title)

    async def notify_dispute_responded(
        self, recipient_id: UUID, responder: User, title: str, dispute_id: UUID
    ):
        """Notify reporter that the other party has responded"""
        await self._tell(recipient_id, "dispute_responded", f"/disputes/{dispute_id}",
                         NotificationType.DISPUTE, person=responder, subject=title)

    async def notify_lease_ready_to_sign(self, recipient_id: UUID, lease_id: UUID):
        """Notify a party that a lease is uploaded and awaiting their e-signature."""
        await self._tell(recipient_id, "lease_ready", f"/leases/{lease_id}/sign", NotificationType.LEASE)

    async def notify_lease_your_turn(self, recipient_id: UUID, lease_id: UUID):
        """The other party has just signed: this one's signature completes the lease."""
        await self._tell(recipient_id, "lease_your_turn", f"/leases/{lease_id}/sign", NotificationType.LEASE)

    async def notify_lease_corrected(self, recipient_id: UUID, lease_id: UUID):
        await self._tell(recipient_id, "lease_corrected", f"/leases/{lease_id}/sign", NotificationType.LEASE)

    async def notify_lease_report_added(self, recipient_id: UUID, lease_id: UUID):
        await self._tell(recipient_id, "lease_report_added", f"/leases/{lease_id}/sign", NotificationType.LEASE)

    async def notify_lease_cancelled(self, recipient_id: UUID, lease_id: UUID):  # noqa: ARG002 (same shape as its siblings)
        await self._tell(recipient_id, "lease_cancelled", "/leases", NotificationType.LEASE)

    async def notify_bank_ready(self, recipient_id: UUID, lease_id: UUID):
        await self._tell(recipient_id, "bank_ready", f"/leases/{lease_id}/sign", NotificationType.LEASE)

    async def notify_bank_changed(self, recipient_id: UUID, lease_id: UUID):
        await self._tell(recipient_id, "bank_changed", f"/leases/{lease_id}/sign", NotificationType.LEASE)

    async def notify_payment_sent(self, recipient_id: UUID, lease_id: UUID):
        await self._tell(recipient_id, "payment_sent", f"/leases/{lease_id}/sign", NotificationType.LEASE)

    async def notify_payment_received(self, recipient_id: UUID, lease_id: UUID):
        await self._tell(recipient_id, "payment_received", f"/leases/{lease_id}/sign", NotificationType.LEASE)

    async def notify_lease_fully_signed(self, recipient_id: UUID, lease_id: UUID):
        """Notify a party that the lease is signed by both sides and proof is available."""
        await self._tell(recipient_id, "lease_signed", f"/leases/{lease_id}/sign", NotificationType.LEASE)

    async def get_user_notifications(
        self, user_id: UUID, unread_only: bool = False, limit: int = 20
    ) -> List[Notification]:
        """Get notifications for a user"""
        query = select(Notification).where(Notification.user_id == user_id)

        if unread_only:
            query = query.where(Notification.read == False)

        query = query.order_by(Notification.created_at.desc()).limit(limit)
        result = await self.db.execute(query)
        return result.scalars().all()

    async def get_unread_count(self, user_id: UUID) -> int:
        """Get count of unread notifications"""
        from sqlalchemy import func

        result = await self.db.execute(
            select(func.count(Notification.id))
            .where(Notification.user_id == user_id)
            .where(Notification.read == False)
        )
        return result.scalar() or 0

    async def mark_as_read(self, notification_id: UUID, user_id: UUID) -> bool:
        """Mark a notification as read"""
        result = await self.db.execute(
            update(Notification)
            .where(Notification.id == notification_id)
            .where(Notification.user_id == user_id)
            .values(read=True, read_at=naive_utcnow())
        )
        await self.db.commit()
        return result.rowcount > 0

    async def mark_all_as_read(self, user_id: UUID) -> int:
        """Mark all notifications as read for a user"""
        result = await self.db.execute(
            update(Notification)
            .where(Notification.user_id == user_id)
            .where(Notification.read == False)
            .values(read=True, read_at=naive_utcnow())
        )
        await self.db.commit()
        return result.rowcount


async def tell_quietly(db: AsyncSession, method_name: str, recipient_id: UUID, lease_id: UUID) -> None:
    """A lease notification that can fail without undoing what it is about."""
    try:
        await getattr(NotificationService(db), method_name)(recipient_id, lease_id)
    except Exception:
        logger.warning("lease notification %s failed", method_name, exc_info=True)
        await db.rollback()  # clear a half-written notification, so the session stays usable


async def tell_about_inventory(db: AsyncSession, kind: str, recipient_id: Optional[UUID], inventory_id: UUID) -> None:
    """Best effort, after the commit."""
    if recipient_id is None:
        return
    try:
        await NotificationService(db)._tell(recipient_id, kind, f"/inventory/{inventory_id}", NotificationType.LEASE)
    except Exception:
        logger.warning("inventory notification %s failed", kind, exc_info=True)
        await db.rollback()


async def tell_about_visit(db: AsyncSession, visit, kind: str, recipient_id: UUID, action_url: str,
                           visitor: Optional[User] = None) -> None:
    """Best effort, after the commit. `visit` has a property_title and a start_time;
    the visitor is shown by given name only."""
    try:
        await NotificationService(db)._tell(
            recipient_id, kind, action_url, NotificationType.VISIT, person=visitor, in_full=False,
            home=visit.property_title, start=visit.start_time.isoformat())
    except Exception:
        logger.warning("visit notification %s failed", kind, exc_info=True)
        await db.rollback()
