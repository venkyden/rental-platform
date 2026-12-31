"""What happens to a listing's applications, visits and photos when the home is let or deleted."""

import logging
from dataclasses import dataclass
from datetime import datetime
from uuid import UUID

from sqlalchemy import delete, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.timeutils import naive_utcnow, utcnow
from app.models.application import Application, ApplicationStatus
from app.models.property import Property, PropertyMedia, PropertyMediaSession
from app.models.visits_and_leases import VisitSlot
from app.services.notification_service import NotificationService, tell_about_visit

logger = logging.getLogger(__name__)

_STILL_OPEN = ("pending", "reviewing", "approved")


def room_is_taken(room) -> bool:
    return isinstance(room, dict) and room.get("status") == "occupied"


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


@dataclass(frozen=True)
class CancelledVisit:
    tenant_id: UUID
    start_time: datetime
    property_title: str


async def cancel_visits(db: AsyncSession, listing: Property, keep_tenant_id: UUID | None = None) -> list[CancelledVisit]:
    """Take back every time still to come; returns the visits people expected. Doesn't commit."""
    query = delete(VisitSlot).where(VisitSlot.property_id == listing.id, VisitSlot.end_time > utcnow())
    if keep_tenant_id is not None:
        query = query.where(VisitSlot.tenant_id.is_distinct_from(keep_tenant_id))
    rows = await db.execute(query.returning(VisitSlot.tenant_id, VisitSlot.start_time)
                            .execution_options(synchronize_session=False))
    return [CancelledVisit(tenant_id, start, str(listing.title)) for tenant_id, start in rows if tenant_id]


async def give_back_visits(db: AsyncSession, tenant_id: UUID) -> list[tuple[CancelledVisit, UUID]]:
    """Free every time an erased student had asked for; returns the visits to come with
    the landlord who expected them. Doesn't commit."""
    theirs = VisitSlot.tenant_id == tenant_id
    rows = await db.execute(
        select(VisitSlot.start_time, Property.title, VisitSlot.landlord_id)
        .join(Property, Property.id == VisitSlot.property_id).where(theirs, VisitSlot.end_time > utcnow()))
    expected = [(CancelledVisit(tenant_id, start, str(title)), landlord_id) for start, title, landlord_id in rows]
    await db.execute(
        update(VisitSlot).where(theirs)
        .values(tenant_id=None, is_booked=False, confirmed_at=None, meeting_link=None)
        .execution_options(synchronize_session=False))
    return expected


async def free_visit(db: AsyncSession, listing: Property, tenant_id: UUID) -> CancelledVisit | None:
    """Give back the time a student holds for this home, their application being over.
    Returns the visit if it was confirmed: the other side still expects it. Doesn't commit."""
    slot = await db.scalar(
        select(VisitSlot).where(
            VisitSlot.property_id == listing.id, VisitSlot.tenant_id == tenant_id,
            VisitSlot.is_booked, VisitSlot.end_time > utcnow())
        .limit(1).with_for_update())
    if slot is None:
        return None
    expected = CancelledVisit(tenant_id, slot.start_time, str(listing.title)) if slot.confirmed_at else None
    slot.tenant_id, slot.is_booked, slot.confirmed_at, slot.meeting_link = None, False, None, None
    return expected


async def tell_visitors(db: AsyncSession, visits: list[CancelledVisit]) -> None:
    for visit in visits:
        await tell_about_visit(db, visit, "visit_cancelled", visit.tenant_id, "/visits")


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
