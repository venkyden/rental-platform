"""
Notification service for creating and sending notifications.
Respects user contact preferences and verification status.
"""

import json
import re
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
from app.services.notification_texts import language_of, text_of

UNREAD_MESSAGE_EMAIL_DELAY = 600  # seconds: time to read a message before an email about it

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


def text_in(notification: Notification, language: str) -> tuple[str, str]:
    """(title, message) in this language; one stored before 2027 keeps its English text."""
    try:
        facts = json.loads(notification.extra_data or "")
        return text_of(facts.pop("kind"), language, facts)
    except (ValueError, KeyError, AttributeError, TypeError):
        return notification.title, notification.message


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
                    notification_type: NotificationType, email: bool = True, **facts) -> None:
        """Tell someone in the app and, unless `email` is False, by the channels they chose."""
        user = await self.db.get(User, user_id)
        if user is None:
            return
        title, message = text_of(kind, language_of(user), facts)
        await self.create_notification(
            user_id=user_id,
            notification_type=notification_type.value,
            title=title,
            message=message,
            action_url=action_url,
            extra_data=json.dumps({"kind": kind, **facts}),
        )
        if email:
            await self._send_via_preferred_channels(
                user_id=user_id, subject=title, message=message, action_url=action_url)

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
        tenant_name: Optional[str],
        property_title: str,
    ):
        """`tenant_name` is None when the landlord may not see who applied yet."""
        await self._tell(landlord_id, "application_received", "/applications/received",
                         NotificationType.APPLICATION, name=tenant_name, home=property_title)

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
                         NotificationType.MESSAGE, home=property_title, question=question)

    async def notify_new_message(
        self, recipient_id: UUID, sender_name: Optional[str], property_title: str,
        conversation_id: UUID, message_id: UUID,
    ):
        """One notification per conversation, brought back by each new message. The email
        waits: it goes only if the message is still unread by then."""
        action_url = f"/inbox?conversation={conversation_id}"
        await self.db.execute(delete(Notification).where(
            Notification.user_id == recipient_id,
            Notification.type == NotificationType.MESSAGE.value,
            Notification.action_url == action_url,
        ))
        await self._tell(recipient_id, "message", action_url, NotificationType.MESSAGE,
                         email=False, name=sender_name, home=property_title)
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
        await self._send_via_preferred_channels(
            user_id=recipient_id, subject=note.title, message=note.message, action_url=action_url)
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
        self, recipient_id: UUID, reporter_name: Optional[str], title: str, dispute_id: UUID
    ):
        """Notify party about a new incident report/dispute"""
        await self._tell(recipient_id, "dispute_created", f"/disputes/{dispute_id}",
                         NotificationType.DISPUTE, name=reporter_name, subject=title)

    async def notify_dispute_responded(
        self, recipient_id: UUID, responder_name: Optional[str], title: str, dispute_id: UUID
    ):
        """Notify reporter that the other party has responded"""
        await self._tell(recipient_id, "dispute_responded", f"/disputes/{dispute_id}",
                         NotificationType.DISPUTE, name=responder_name, subject=title)

    async def notify_lease_ready_to_sign(self, recipient_id: UUID, lease_id: UUID):
        """Notify a party that a lease is uploaded and awaiting their e-signature."""
        await self._tell(recipient_id, "lease_ready", f"/leases/{lease_id}/sign", NotificationType.LEASE)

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

