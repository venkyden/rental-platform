"""Visits: a landlord offers times, a student asks for one, the landlord confirms or declines."""

import secrets
from datetime import timedelta
from typing import Annotated, List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import AwareDatetime, BaseModel, Field, model_validator
from sqlalchemy import and_, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.core.rate_limit import limiter
from app.core.timeutils import utcnow
from app.models.property import Property
from app.models.user import User
from app.models.visits_and_leases import VisitSlot
from app.routers.auth import get_current_user
from app.services.listing_closure import lock_listing
from app.services.listing_privacy import given_name
from app.services.notification_service import tell_about_visit

router = APIRouter(tags=["Visits & Leases"])

_LONGEST = timedelta(hours=4)
_FURTHEST = timedelta(days=365)


class VisitSlotCreate(BaseModel):
    property_id: UUID
    start_time: AwareDatetime
    end_time: AwareDatetime
    is_video: bool = False
    room_index: Optional[int] = Field(None, ge=0, le=50)  # null = the whole home
    room_label: Optional[str] = Field(None, max_length=100)

    @model_validator(mode="after")
    def _possible(self):
        now = utcnow()
        if not now < self.start_time < now + _FURTHEST:
            raise ValueError("The visit must start in the future, within a year")
        if not timedelta(0) < self.end_time - self.start_time <= _LONGEST:
            raise ValueError("The visit must end after it starts, within four hours")
        return self


class PublicVisitSlotResponse(BaseModel):
    """What anyone may see of a free time: nothing about people, no video link."""

    model_config = {"from_attributes": True}

    id: UUID
    property_id: UUID
    start_time: AwareDatetime
    end_time: AwareDatetime
    is_video: bool
    room_index: Optional[int] = None
    room_label: Optional[str] = None


class VisitResponse(PublicVisitSlotResponse):
    """A time as one of its two sides sees it."""

    property_title: str
    is_host: bool
    is_booked: bool
    confirmed: bool
    visitor_name: Optional[str] = None  # the given name, for a landlord whose identity is checked
    address: Optional[str] = None  # for the student, once confirmed on site
    meeting_link: Optional[str] = None  # for both, once confirmed by video


def _as_seen_by(slot: VisitSlot, user: User) -> VisitResponse:
    home, is_host, confirmed = slot.property, slot.landlord_id == user.id, slot.confirmed_at is not None
    return VisitResponse(
        **PublicVisitSlotResponse.model_validate(slot).model_dump(),
        property_title=home.title,
        is_host=is_host,
        is_booked=slot.is_booked,
        confirmed=confirmed,
        visitor_name=given_name(slot.tenant) if is_host and slot.tenant and user.identity_verified else None,
        address=f"{home.address_line1}, {home.postal_code} {home.city}" if confirmed and not slot.is_video else None,
        meeting_link=slot.meeting_link if confirmed else None,
    )


async def _slot(db: AsyncSession, *conditions) -> VisitSlot:
    """One time, held until the commit so two answers can't cross. 404 unless it matches."""
    slot = await db.scalar(
        select(VisitSlot).where(*conditions).with_for_update(of=VisitSlot)
        .options(selectinload(VisitSlot.property), selectinload(VisitSlot.tenant)))
    if slot is None:
        raise HTTPException(status_code=404, detail="Visit not found")
    if slot.end_time <= utcnow():
        raise HTTPException(status_code=409, detail="visit_over")
    return slot


@router.post("/visits/slots", response_model=List[PublicVisitSlotResponse])
async def create_visit_slots(
    slots: Annotated[List[VisitSlotCreate], Field(min_length=1, max_length=50)],
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Offer times to visit one home."""
    property_id = slots[0].property_id
    if any(s.property_id != property_id for s in slots):
        raise HTTPException(status_code=422, detail="Times must be for one home")
    home = await lock_listing(db, property_id)  # so a double click can't add a time twice
    if not home or home.status == "deleted":
        raise HTTPException(status_code=404, detail="Property not found")
    if home.landlord_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to manage visits for this property")

    created = []
    for new in slots:
        if await db.scalar(select(VisitSlot.id).where(
            VisitSlot.property_id == property_id, VisitSlot.room_index.is_not_distinct_from(new.room_index),
            VisitSlot.start_time < new.end_time, VisitSlot.end_time > new.start_time,
        ).limit(1)):
            raise HTTPException(status_code=409, detail="visit_time_taken")
        slot = VisitSlot(**new.model_dump(), landlord_id=current_user.id, is_booked=False)
        db.add(slot)
        await db.flush()
        created.append(slot)
    await db.commit()
    return created


@router.get("/visits/slots/{property_id}", response_model=List[PublicVisitSlotResponse])
async def get_property_visit_slots(property_id: UUID, db: AsyncSession = Depends(get_db)):
    """The free times of a published home."""
    rows = await db.scalars(
        select(VisitSlot).join(Property, Property.id == VisitSlot.property_id)
        .where(VisitSlot.property_id == property_id, Property.status == "active",
               VisitSlot.is_booked.is_(False), VisitSlot.start_time > utcnow())
        .order_by(VisitSlot.start_time))
    return rows.all()


@router.get("/visits/mine", response_model=List[VisitResponse])
async def get_my_visits(
    property_id: Optional[UUID] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """The visits I asked for and the times I offer, until they are over."""
    query = select(VisitSlot).where(
        VisitSlot.end_time > utcnow(),
        or_(VisitSlot.landlord_id == current_user.id,
            and_(VisitSlot.tenant_id == current_user.id, VisitSlot.is_booked)))
    if property_id:
        query = query.where(VisitSlot.property_id == property_id)
    rows = await db.scalars(
        query.order_by(VisitSlot.start_time)
        .options(selectinload(VisitSlot.property), selectinload(VisitSlot.tenant)))
    return [_as_seen_by(slot, current_user) for slot in rows]


@router.post("/visits/book/{slot_id}", response_model=VisitResponse)
@limiter.limit("20/hour")  # each request emails the landlord
async def book_visit(
    request: Request,  # noqa: ARG001 (required by the limiter)
    slot_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Ask for a time. It is a request until the landlord confirms it."""
    property_id = await db.scalar(select(VisitSlot.property_id).where(VisitSlot.id == slot_id))
    # The home first, then the time: the order used when a listing closes.
    home = await lock_listing(db, property_id) if property_id else None
    if home is None:
        raise HTTPException(status_code=404, detail="Visit not found")
    seen = await ask_for_time(db, slot_id, home, current_user)
    landlord = await db.get(User, home.landlord_id)
    visitor = current_user if landlord.identity_verified else None
    await db.commit()
    await tell_about_visit(db, seen, "visit_asked", home.landlord_id, "/visits", visitor=visitor)
    return seen


async def ask_for_time(db: AsyncSession, slot_id: UUID, home: Property, student: User) -> VisitResponse:
    """Hold a free time of this home, which the caller has locked. Doesn't commit, tells nobody."""
    slot = await _slot(db, VisitSlot.id == slot_id, VisitSlot.property_id == home.id)
    if home.landlord_id == student.id:
        raise HTTPException(status_code=403, detail="You cannot visit your own home")
    if slot.is_booked or slot.start_time <= utcnow() or home.status != "active":
        raise HTTPException(status_code=409, detail="visit_time_taken")
    if await db.scalar(select(VisitSlot.id).where(
        VisitSlot.property_id == home.id, VisitSlot.tenant_id == student.id,
        VisitSlot.is_booked, VisitSlot.end_time > utcnow(),
    ).limit(1)):
        raise HTTPException(status_code=409, detail="visit_already_asked")

    slot.is_booked, slot.tenant = True, student
    return _as_seen_by(slot, student)


async def visits_waiting_for(db: AsyncSession, landlord: User) -> dict[tuple[UUID, UUID], VisitResponse]:
    """The visits asked for or confirmed, still to come, by (home, student)."""
    slots = await db.scalars(
        select(VisitSlot).where(VisitSlot.landlord_id == landlord.id, VisitSlot.is_booked, VisitSlot.end_time > utcnow())
        .options(selectinload(VisitSlot.property), selectinload(VisitSlot.tenant)))
    return {(slot.property_id, slot.tenant_id): _as_seen_by(slot, landlord) for slot in slots}


@router.post("/visits/slots/{slot_id}/confirm", response_model=VisitResponse)
async def confirm_visit(
    slot_id: UUID, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db),
):
    """The landlord agrees: the student now sees the street, or both get the video link."""
    slot = await _slot(db, VisitSlot.id == slot_id, VisitSlot.landlord_id == current_user.id)
    if not current_user.identity_verified:  # as for accepting an application
        raise HTTPException(status_code=403, detail="Identity verification required to confirm a visit")
    if not slot.is_booked or slot.property.status not in ("active", "rented"):
        raise HTTPException(status_code=409, detail="This visit can't be confirmed")
    already, tenant_id = slot.confirmed_at is not None, slot.tenant_id
    if not already:
        slot.confirmed_at = utcnow()
        if slot.is_video:  # a random room: the time's own id is public
            slot.meeting_link = f"https://meet.jit.si/roomivo-{secrets.token_urlsafe(16)}"
    seen = _as_seen_by(slot, current_user)
    await db.commit()
    if not already:
        await tell_about_visit(db, seen, "visit_confirmed", tenant_id, "/visits")
    return seen


@router.post("/visits/slots/{slot_id}/cancel", status_code=status.HTTP_200_OK)
async def cancel_my_visit(
    slot_id: UUID, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db),
):
    """The student no longer comes: the time is free again."""
    slot = await _slot(db, VisitSlot.id == slot_id, VisitSlot.tenant_id == current_user.id, VisitSlot.is_booked)
    seen, landlord_id = _as_seen_by(slot, current_user), slot.landlord_id
    slot.is_booked, slot.tenant, slot.confirmed_at, slot.meeting_link = False, None, None, None
    await db.commit()
    await tell_about_visit(db, seen, "visit_cancelled", landlord_id, "/visits")
    return {"status": "cancelled"}


@router.delete("/visits/slots/{slot_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_visit_slot(
    slot_id: UUID, current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db),
):
    """The landlord takes a time back: a free one, a request declined or a visit cancelled."""
    slot = await _slot(db, VisitSlot.id == slot_id, VisitSlot.landlord_id == current_user.id)
    seen, tenant_id = _as_seen_by(slot, current_user), slot.tenant_id
    await db.delete(slot)
    await db.commit()
    if tenant_id:
        await tell_about_visit(db, seen, "visit_cancelled", tenant_id, f"/properties/{seen.property_id}")
