"""What happens to a listing's applications and photos when the home is let or deleted."""

import logging
from uuid import UUID

from sqlalchemy import delete, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.timeutils import naive_utcnow
from app.models.application import Application, ApplicationStatus
from app.models.property import Property, PropertyMedia, PropertyMediaSession
from app.services.notification_service import NotificationService

logger = logging.getLogger(__name__)

_STILL_OPEN = ("pending", "reviewing", "approved")


async def lock_listing(db: AsyncSession, property_id: UUID) -> Property | None:
    """Hold the listing while it closes, so nobody applies in between. key_share:
    a lease being created only references the row and must not wait (deadlock)."""
    return await db.scalar(
        select(Property).where(Property.id == property_id)
        .with_for_update(key_share=True).execution_options(populate_existing=True))


async def close_applications(db: AsyncSession, property_id: UUID, keep_tenant_id: UUID | None = None) -> list[UUID]:
    """Close every unanswered or accepted application; returns who to tell. Doesn't commit."""
    query = update(Application).where(
        Application.property_id == property_id, Application.status.in_(_STILL_OPEN))
    if keep_tenant_id is not None:
        query = query.where(Application.tenant_id != keep_tenant_id)
    result = await db.execute(
        query.values(status=ApplicationStatus.CLOSED.value, updated_at=naive_utcnow())
        .returning(Application.tenant_id).execution_options(synchronize_session=False))
    return list(result.scalars())


async def erase_media_rows(db: AsyncSession, listing: Property) -> None:
    """Forget the photos of a deleted listing; the caller erases the files after its commit."""
    await db.execute(delete(PropertyMedia).where(PropertyMedia.property_id == listing.id))
    await db.execute(delete(PropertyMediaSession).where(PropertyMediaSession.property_id == listing.id))
    listing.photos = None


async def tell_applicants(db: AsyncSession, tenant_ids: list[UUID], title: str) -> None:
    """Best effort, after the commit: a failed notification must not undo the closure."""
    for tenant_id in tenant_ids:
        try:
            await NotificationService(db).notify_listing_closed(tenant_id, title)
        except Exception:
            logger.warning("Listing-closed notification failed", exc_info=True)
            await db.rollback()
