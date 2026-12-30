"""
API endpoints for user notifications.
"""

from typing import List, Literal, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.timeutils import UtcDatetime
from app.models.user import User
from app.routers.auth import get_current_user
from app.services.notification_service import NotificationService, current_link, text_in
from app.services.notification_texts import language_of

router = APIRouter(prefix="/notifications", tags=["Notifications"])


class NotificationResponse(BaseModel):
    id: str
    type: str
    title: str
    message: str
    action_url: Optional[str]
    read: bool
    created_at: UtcDatetime

    class Config:
        from_attributes = True


class UnreadCountResponse(BaseModel):
    count: int


@router.get("", response_model=List[NotificationResponse])
async def list_notifications(
    unread_only: bool = False,
    limit: int = 20,
    language: Optional[Literal["fr", "en"]] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get user's notifications"""
    service = NotificationService(db)
    notifications = await service.get_user_notifications(
        user_id=current_user.id,
        unread_only=unread_only,
        limit=min(limit, 50),  # Cap at 50
    )
    role = getattr(current_user.role, "value", current_user.role)
    is_landlord = role in ("landlord", "property_manager")
    texts = [text_in(n, language or language_of(current_user)) for n in notifications]
    return [
        NotificationResponse(
            id=str(n.id),
            type=n.type,
            title=title,
            message=message,
            action_url=current_link(n.action_url, is_landlord),
            read=n.read,
            created_at=n.created_at,
        )
        for n, (title, message) in zip(notifications, texts)
    ]


@router.get("/unread-count", response_model=UnreadCountResponse)
async def get_unread_count(
    current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    """Get count of unread notifications (for badge)"""
    service = NotificationService(db)
    count = await service.get_unread_count(current_user.id)
    return UnreadCountResponse(count=count)


@router.post("/{notification_id}/read")
async def mark_notification_read(
    notification_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Mark a single notification as read"""
    service = NotificationService(db)
    success = await service.mark_as_read(notification_id, current_user.id)
    if not success:
        raise HTTPException(status_code=404, detail="Notification not found")
    return {"status": "read"}


@router.post("/read-all")
async def mark_all_notifications_read(
    current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    """Mark all notifications as read"""
    service = NotificationService(db)
    count = await service.mark_all_as_read(current_user.id)
    return {"status": "ok", "marked_read": count}
