"""
API endpoints for managing Rental Applications (Candidatures).
"""

from datetime import datetime
from app.core.timeutils import naive_utcnow
from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel as PydanticBaseModel
from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.models.application import Application, ApplicationStatus
from app.models.property import Property
from app.models.schemas import ApplicationCreate, ApplicationResponse
from app.models.user import LOAN_BAND, User
from app.routers.auth import get_current_user
from app.routers.visits import VisitResponse, ask_for_time, visits_waiting_for
from app.services.guarantor_compliance import rent_within_limits
from app.services.listing_closure import free_visit
from app.services.notification_service import NotificationService, tell_about_visit

router = APIRouter(prefix="/applications", tags=["Applications"])


class ReceivedApplicationResponse(ApplicationResponse):
    visit: Optional[VisitResponse] = None  # asked for by the same student, for the same home


def _for_landlord(application: Application, landlord: User) -> ApplicationResponse:
    """What a landlord may see of an application. Applicants are told their
    checks are shared only with landlords whose own identity has been checked,
    so until then the landlord sees that an application exists, not who sent it
    (the cover letter is free text and may name them)."""
    response = ApplicationResponse.model_validate(application)
    if not landlord.identity_verified:
        return response.model_copy(update={"tenant": None, "cover_letter": None})
    if response.tenant is not None:
        response = response.model_copy(update={"tenant": _bands_for_listing(response.tenant, application)})
    return response


def _for_tenant(application: Application) -> ApplicationResponse:
    """The student's own application; the street only once they are accepted."""
    response = ApplicationResponse.model_validate(application)
    if response.property is not None and application.status != ApplicationStatus.APPROVED:
        home = response.property.model_copy(update={"address_line1": None})
        response = response.model_copy(update={"property": home})
    return response


def _bands_for_listing(summary, application: Application):
    """A band only means something against the rent it was measured on. The
    tenant types that rent when checking; show the band for this listing only if
    it was measured against at least this listing's rent (whole euros, as the
    checked rent is stored). Bands recorded before the rent was kept are withheld
    without saying the rent was lower: nobody knows."""
    listing = application.property
    listing_rent = int((application.property.monthly_rent if application.property else None) or 0)
    tenant = application.tenant
    update = {}
    if listing and summary.guarantor_status == "verified":
        update["guarantee_covers_rent"] = rent_within_limits(
            (tenant.guarantor_data or {}).get("rent_limits"), listing.postal_code,
            listing.rent_with_charges,
        )
    if listing and summary.guarantor_checked_on:
        update["guarantor_income_covers"] = application.guarantor_income_covers(listing)
    for band_field, rent in (("income_band", tenant.income_band_rent), ("funds_band", tenant.funds_band_rent)):
        if getattr(summary, band_field) == LOAN_BAND:
            continue  # a loan approval isn't measured against any rent
        if getattr(summary, band_field) and (rent is None or rent < listing_rent):
            update[band_field] = None
            if rent is not None:
                update["band_below_listing_rent"] = True
    if update.get("funds_band", "keep") is None:
        update["funds_from_sponsor"] = False
    return summary.model_copy(update=update) if update else summary


@router.post(
    "", response_model=ApplicationResponse, status_code=status.HTTP_201_CREATED
)
async def create_application(
    application_in: ApplicationCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Submit a new application for a property"""

    # WP3 gate: applications without a bio read as anonymous to the landlord.
    if not (current_user.bio or "").strip():
        raise HTTPException(
            status_code=422,
            detail="tenant_bio_required",
        )

    # 1. Check if property exists
    result = await db.execute(
        select(Property).where(Property.id == application_in.property_id)
        .with_for_update(read=True)  # waits for a listing being let or deleted
    )
    property_obj = result.scalar_one_or_none()
    if not property_obj:
        raise HTTPException(status_code=404, detail="Property not found")

    # Only a published listing accepts applications. GET /properties/{id} already
    # 403s a non-owner on anything that isn't active, but this path never checked
    # status — so anyone holding the UUID of a draft, rented or archived listing
    # could still apply, and the landlord got an application for a listing they
    # had not published.
    if property_obj.status != "active":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This listing is not accepting applications",
        )

    # 2. Check if already applied
    result = await db.execute(
        select(Application)
        .where(Application.tenant_id == current_user.id)
        .where(Application.property_id == application_in.property_id)
    )
    existing = result.scalar_one_or_none()
    if existing:
        # 409 Conflict — duplicate application is a resource-state conflict,
        # not a malformed request (per API design standards).
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You have already applied to this property",
        )

    # 3. Create Application
    new_app = Application(
        tenant_id=current_user.id,
        property_id=application_in.property_id,
        status=ApplicationStatus.PENDING,
        cover_letter=application_in.cover_letter,
    )
    new_app.keep_guarantor_income(current_user, property_obj)

    db.add(new_app)
    try:
        await db.flush()
        # Both or neither: a time taken meanwhile leaves no application behind.
        visit = (await ask_for_time(db, application_in.visit_slot_id, property_obj, current_user)
                 if application_in.visit_slot_id else None)
        await db.commit()
    except IntegrityError:
        # Concurrent duplicate beat the pre-check to the unique constraint.
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You have already applied to this property",
        )

    # Load with details for response and notifications
    result = await db.execute(
        select(Application)
        .options(
            selectinload(Application.tenant),
            selectinload(Application.property)
        )
        .where(Application.id == new_app.id)
    )
    new_app = result.scalar_one()

    # Notify Landlord. Same rule as _for_landlord: the applicant's name only
    # once the landlord's identity is checked; never the email.
    landlord = await db.get(User, new_app.property.landlord_id)
    notification_service = NotificationService(db)
    await notification_service.notify_application_received(
        landlord_id=new_app.property.landlord_id,
        tenant=current_user if landlord and landlord.identity_verified else None,
        property_title=new_app.property.title,
        visit_start=visit.start_time if visit else None,
    )

    return _for_tenant(new_app)


@router.get("/me", response_model=List[ApplicationResponse])
async def list_my_applications(
    current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    """List applications submitted by the current user"""
    result = await db.execute(
        select(Application)
        .options(
            selectinload(Application.tenant),
            selectinload(Application.property)
        )
        .where(Application.tenant_id == current_user.id)
        .order_by(Application.created_at.desc())
    )
    return [_for_tenant(a) for a in result.scalars().all()]


@router.get("/received", response_model=List[ReceivedApplicationResponse])
async def list_received_applications(
    current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    """List applications received for my properties (Landlord)"""
    # Join with Property to filter by landlord_id
    result = await db.execute(
        select(Application)
        .join(Application.property)
        .options(
            selectinload(Application.tenant),
            selectinload(Application.property)
        )
        .where(
            Property.landlord_id == current_user.id,
            # A deleted listing can no longer be let; its applications are not actionable.
            or_(Property.status.is_(None), Property.status != "deleted"),
        )
        .order_by(Application.created_at.desc())
    )
    visits = await visits_waiting_for(db, current_user)
    return [
        ReceivedApplicationResponse(
            **_for_landlord(a, current_user).model_dump(), visit=visits.get((a.property_id, a.tenant_id)))
        for a in result.scalars().all()
    ]


@router.get("/{application_id}", response_model=ApplicationResponse)
async def get_application(
    application_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Get detailed application by ID"""
    result = await db.execute(
        select(Application)
        .options(
            selectinload(Application.tenant),
            selectinload(Application.property)
        )
        .where(Application.id == application_id)
    )
    application = result.scalar_one_or_none()
    if not application:
        raise HTTPException(status_code=404, detail="Application not found")

    # Authorize: Only the applying tenant or the property landlord can view it
    if (application.tenant_id != current_user.id and 
        application.property.landlord_id != current_user.id):
        raise HTTPException(
            status_code=403, detail="Not authorized to view this application"
        )

    if application.tenant_id == current_user.id:
        return _for_tenant(application)
    return _for_landlord(application, current_user)


class ApplicationUpdate(PydanticBaseModel):
    status: ApplicationStatus


_LANDLORD_SETTABLE = {ApplicationStatus.REVIEWING, ApplicationStatus.APPROVED, ApplicationStatus.REJECTED}
_CLOSED_TO_LANDLORD = {"withdrawn", "lease_created", "closed"}


@router.patch("/{application_id}", response_model=ApplicationResponse)
async def update_application_status(
    application_id: UUID,
    update_data: ApplicationUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Update application status (Landlord only)"""
    # 1. Get Application + Property + Tenant
    result = await db.execute(
        select(Application)
        .options(
            selectinload(Application.property),
            selectinload(Application.tenant)
        )
        .where(Application.id == application_id)
        # Row lock: a concurrent withdraw or lease creation waits, so the
        # status check below sees the current status.
        .with_for_update(of=Application)
    )
    application = result.scalar_one_or_none()

    if not application:
        raise HTTPException(status_code=404, detail="Application not found")

    # 2. Verify Ownership
    if application.property.landlord_id != current_user.id:
        raise HTTPException(
            status_code=403, detail="Not authorized to manage this application"
        )
    # A landlord can't see an applicant until their own identity is checked,
    # so they can't answer one either.
    if not current_user.identity_verified:
        raise HTTPException(
            status_code=403, detail="Identity verification required to answer applicants"
        )

    # 3. Landlords decide; they don't act for the tenant. Withdrawing is the
    # tenant's own act (DELETE), and an application the tenant withdrew, or
    # that a lease was created from, is closed to landlord changes.
    if update_data.status not in _LANDLORD_SETTABLE:
        raise HTTPException(
            status_code=422,
            detail="A landlord can set an application to reviewing, approved or rejected only.",
        )
    current = getattr(application.status, "value", application.status)
    if current in _CLOSED_TO_LANDLORD:
        raise HTTPException(
            status_code=409,
            detail=f"This application is {current}: its status can no longer be changed.",
        )

    # 4. Update
    application.status = update_data.status
    application.updated_at = naive_utcnow()
    visit = (await free_visit(db, application.property, application.tenant_id)
             if update_data.status == ApplicationStatus.REJECTED else None)

    await db.commit()
    await db.refresh(application)

    if update_data.status.value != current:
        await NotificationService(db).notify_application_status_changed(
            tenant_id=application.tenant_id,
            property_title=application.property.title,
            new_status=update_data.status.value,
        )
    if visit:
        await tell_about_visit(db, visit, "visit_cancelled", application.tenant_id, "/visits")

    return _for_landlord(application, current_user)


@router.delete("/{application_id}", response_model=ApplicationResponse)
async def withdraw_application(
    application_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Withdraw application (Tenant applicant only)"""
    result = await db.execute(
        select(Application)
        .options(
            selectinload(Application.tenant),
            selectinload(Application.property)
        )
        .where(Application.id == application_id)
        .with_for_update(of=Application)  # serialised with landlord updates and lease creation
    )
    application = result.scalar_one_or_none()
    if not application:
        raise HTTPException(status_code=404, detail="Application not found")

    # Only applicant can withdraw
    if application.tenant_id != current_user.id:
        raise HTTPException(
            status_code=403, detail="Only the applying tenant can withdraw this application"
        )

    # Once a lease was created from it, the application is done: withdrawing
    # would leave it 'withdrawn' next to a live lease.
    if getattr(application.status, "value", application.status) == "lease_created":
        raise HTTPException(
            status_code=409,
            detail="A lease was already created from this application; it can no longer be withdrawn.",
        )

    before = getattr(application.status, "value", application.status)
    if before == "withdrawn":
        return _for_tenant(application)
    application.status = ApplicationStatus.WITHDRAWN
    application.updated_at = naive_utcnow()
    visit = await free_visit(db, application.property, application.tenant_id)

    await db.commit()
    await db.refresh(application)

    if before not in ("rejected", "closed"):  # already over for the landlord
        await NotificationService(db).notify_application_withdrawn(
            landlord_id=application.property.landlord_id, property_title=application.property.title)
    if visit:
        await tell_about_visit(db, visit, "visit_cancelled", application.property.landlord_id, "/visits")

    return _for_tenant(application)
