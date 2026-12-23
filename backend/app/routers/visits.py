import os
from datetime import datetime
from app.core.timeutils import utcnow
from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import and_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.property import Property
from app.models.user import User
from app.models.visits_and_leases import Lease, VisitSlot
from app.routers.auth import get_current_user
from app.services.lease_rules import LEASE_TYPES, max_deposit, validate_deposit

router = APIRouter(tags=["Visits & Leases"])

# --- Schemas ---


class VisitSlotCreate(BaseModel):
    property_id: UUID
    start_time: datetime
    end_time: datetime
    room_index: Optional[int] = None  # null = property-level visit
    room_label: Optional[str] = None  # e.g. 'Bedroom 1'


class VisitSlotResponse(BaseModel):
    id: UUID
    property_id: UUID
    start_time: datetime
    end_time: datetime
    is_booked: bool
    meeting_link: Optional[str] = None
    room_index: Optional[int] = None
    room_label: Optional[str] = None


class PublicVisitSlotResponse(BaseModel):
    """Slot shape for the UNAUTHENTICATED listing.

    Structurally cannot carry meeting_link, so the private booking URL can never
    leak from a public endpoint — the guarantee no longer depends on a
    (distant) is_booked filter staying correct. Defence in depth after the
    by-room leak (audit #4).
    """
    id: UUID
    property_id: UUID
    start_time: datetime
    end_time: datetime
    is_booked: bool
    room_index: Optional[int] = None
    room_label: Optional[str] = None


from app.core.emails import LowercaseEmailText

class DirectLeaseGenerateRequest(BaseModel):
    tenant_email: LowercaseEmailText
    rent_amount: float = Field(gt=0, allow_inf_nan=False)
    start_date: str
    lease_type: str = "meuble"
    deposit_amount: Optional[float] = Field(default=None, ge=0, allow_inf_nan=False)
    charges_amount: Optional[float] = Field(default=None, ge=0, allow_inf_nan=False)
    duration_months: Optional[int] = None


# --- Visit Endpoints ---


@router.post("/visits/leases/generate")
async def generate_lease_directly(
    property_id: UUID,
    request: DirectLeaseGenerateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Generate a lease directly from the property VisitScheduler UI"""
    # Check property ownership
    result = await db.execute(select(Property).where(Property.id == property_id))
    property_obj = result.scalar_one_or_none()

    if not property_obj or property_obj.landlord_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")

    # Same gate as /leases/create: a lease is a legal document, signed by a
    # verified landlord.
    if not current_user.identity_verified:
        raise HTTPException(status_code=403, detail="Identity verification required to create leases")

    # The tenant must have applied to this place and been accepted. Anything
    # else (a stranger, an unknown email) gets the same answer, so this cannot
    # be used to learn who has an account, nor to tie a stranger to the place.
    from app.models.application import Application, ApplicationStatus

    result = await db.execute(select(User).where(User.email == request.tenant_email))
    tenant = result.scalar_one_or_none()
    accepted = None
    if tenant:
        accepted = (
            await db.execute(
                select(Application.id).where(
                    Application.property_id == property_id,
                    Application.tenant_id == tenant.id,
                    Application.status == ApplicationStatus.APPROVED,
                ).limit(1)
            )
        ).first()
    if not tenant or accepted is None:
        raise HTTPException(
            status_code=404, detail="No accepted applicant with that email for this property"
        )

    # Décret 2015-981, same rule as /leases/create: no furnished lease for a home
    # whose owner marked a required item absent or not working.
    from app.routers.leases import _refuse_furnished_lease_with_missing_items
    _refuse_furnished_lease_with_missing_items(request.lease_type, property_obj)

    # Deposit: loi 89 art. 22 / loi ELAN art. 25-12, same rule as /leases/create.
    # The old `deposit_amount or rent * 2` turned a bail mobilité's 0 into two
    # months, and never checked a typed amount against the cap.
    if request.deposit_amount is not None:
        deposit = float(request.deposit_amount)
        cap_errors = validate_deposit(request.lease_type, deposit, request.rent_amount)
        if cap_errors:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=" ".join(cap_errors))
    elif request.lease_type in LEASE_TYPES:
        deposit = max_deposit(request.lease_type, request.rent_amount)
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Un dépôt de garantie explicite est requis pour le type de bail « {request.lease_type} ».",
        )

    # Create dummy lease entry just to satisfy the download endpoint
    lease = Lease(
        property_id=property_id,
        landlord_id=current_user.id,
        tenant_id=tenant.id,
        start_date=datetime.strptime(request.start_date, "%Y-%m-%d").date(),
        rent_amount=request.rent_amount,
        deposit_amount=deposit,
        charges_amount=request.charges_amount or 0,
        lease_type=request.lease_type,
        status="generated",
    )
    db.add(lease)
    await db.commit()
    await db.refresh(lease)

    response = {
        "download_url": f"/leases/{lease.id}/download",
        "lease_type": request.lease_type,
    }
    from app.routers.messages import post_lease_ready_message
    await post_lease_ready_message(db, lease)
    return response




@router.post("/visits/slots", response_model=List[VisitSlotResponse])
async def create_visit_slots(
    slots: List[VisitSlotCreate],
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Create availability slots for property visits"""
    created_slots = []

    # Verify ownership of property
    # In a real app, optimize this to check once per property_id
    for slot_data in slots:
        # Check property
        query = select(Property).where(Property.id == slot_data.property_id)
        result = await db.execute(query)
        property = result.scalar_one_or_none()

        if not property:
            raise HTTPException(status_code=404, detail="Property not found")

        if property.landlord_id != current_user.id:
            raise HTTPException(
                status_code=403,
                detail="Not authorized to manage visits for this property",
            )

        visit_slot = VisitSlot(
            property_id=slot_data.property_id,
            landlord_id=current_user.id,
            start_time=slot_data.start_time,
            end_time=slot_data.end_time,
            is_booked=False,
            room_index=slot_data.room_index,
            room_label=slot_data.room_label,
        )
        db.add(visit_slot)
        created_slots.append(visit_slot)

    await db.commit()
    for slot in created_slots:
        await db.refresh(slot)

    return created_slots


@router.get("/visits/slots/{property_id}", response_model=List[PublicVisitSlotResponse])
async def get_property_visit_slots(
    property_id: UUID,
    room_index: Optional[int] = None,
    db: AsyncSession = Depends(get_db),
):
    """Get available visit slots for a property, optionally filtered by room"""
    conditions = [
        VisitSlot.property_id == property_id,
        VisitSlot.is_booked == False,
        VisitSlot.start_time > utcnow(),
    ]

    if room_index is not None:
        conditions.append(VisitSlot.room_index == room_index)

    query = (
        select(VisitSlot)
        .where(and_(*conditions))
        .order_by(VisitSlot.start_time)
    )

    result = await db.execute(query)
    return result.scalars().all()


@router.get("/visits/slots/{property_id}/by-room")
async def get_slots_by_room(
    property_id: UUID, db: AsyncSession = Depends(get_db)
):
    """Get visit slots grouped by room"""
    query = (
        select(VisitSlot)
        .where(
            and_(
                VisitSlot.property_id == property_id,
                VisitSlot.start_time > utcnow(),
            )
        )
        .order_by(VisitSlot.room_index, VisitSlot.start_time)
    )

    result = await db.execute(query)
    slots = result.scalars().all()

    # Group by room
    grouped = {}
    for slot in slots:
        key = slot.room_label or (f"Room {slot.room_index + 1}" if slot.room_index is not None else "Property")
        if key not in grouped:
            grouped[key] = {"room_index": slot.room_index, "room_label": key, "slots": []}
        grouped[key]["slots"].append({
            "id": str(slot.id),
            "start_time": slot.start_time.isoformat(),
            "end_time": slot.end_time.isoformat(),
            "is_booked": slot.is_booked,
            # meeting_link intentionally omitted: this endpoint is unauthenticated
            # and returns booked slots too — the private video-call URL must never
            # leak. The booking tenant receives it in the POST /visits/book response.
        })

    return list(grouped.values())


@router.post("/visits/book/{slot_id}")
async def book_visit(
    slot_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Book a visit slot"""
    # Lock the row FOR UPDATE so two concurrent bookings serialize: the second
    # transaction blocks until the first commits, then sees is_booked=True.
    # Without this lock both requests read is_booked=False and double-book.
    query = select(VisitSlot).where(VisitSlot.id == slot_id).with_for_update()
    result = await db.execute(query)
    slot = result.scalar_one_or_none()

    if not slot:
        raise HTTPException(status_code=404, detail="Slot not found")

    if slot.is_booked:
        raise HTTPException(status_code=400, detail="Slot already booked")

    slot.is_booked = True
    slot.tenant_id = current_user.id
    # Derive the room from an unguessable secret, NOT slot.id: the slot id is
    # exposed in public slot listings, so a rental-{slot.id} room could be joined
    # by anyone who saw the listing. A random token keeps the visit private.
    import secrets
    slot.meeting_link = f"https://meet.jit.si/rental-{secrets.token_urlsafe(12)}"

    await db.commit()
    await db.refresh(slot)

    return {"message": "Visit booked successfully", "meeting_link": slot.meeting_link}


@router.get("/visits/slots/{slot_id}/meeting")
async def get_visit_meeting_link(
    slot_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Return the private meeting link for a booked visit.

    Authorized to the booking tenant or the property landlord only — the link is
    NOT derivable from public data (see book_visit) and is never exposed by the
    unauthenticated slot listings. This is how the landlord (and the tenant, on
    return) retrieves the room to join.
    """
    slot = (
        await db.execute(select(VisitSlot).where(VisitSlot.id == slot_id))
    ).scalar_one_or_none()
    if not slot or not slot.is_booked:
        raise HTTPException(status_code=404, detail="Booked visit not found")
    if current_user.id not in (slot.tenant_id, slot.landlord_id):
        raise HTTPException(status_code=403, detail="Not authorized to access this visit")
    return {
        "meeting_link": slot.meeting_link,
        "start_time": slot.start_time.isoformat(),
        "end_time": slot.end_time.isoformat(),
    }
