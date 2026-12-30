"""
Leases Router - Lease Generation and Management.
Provides endpoints for generating, downloading, and managing lease documents.
"""

import logging
from datetime import date, datetime
from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.application import Application
from app.models.agency import Agency
from app.models.property import Property
from app.services.agency_rules import PROBLEMS_FR, card_problem
from app.models.user import User
from app.models.visits_and_leases import Lease
from app.routers.auth import get_current_user
from app.services import esign
from app.services.lease_rules import FURNISHED_REQUIRED_ITEMS, LEASE_TYPES, max_deposit, validate_deposit
from app.services.listing_privacy import position_for
from app.services.storage import storage, StorageUnavailableError
from app.services.walkthrough_catalogue import bedroom_count, furnished_gaps

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/leases", tags=["leases"])


class LeaseCreateRequest(BaseModel):
    application_id: UUID
    lease_type: str = "meuble"
    start_date: date
    rent_override: Optional[float] = None
    charges_override: Optional[float] = None
    deposit_override: Optional[float] = None


class LeaseResponse(BaseModel):
    id: UUID
    property_id: UUID
    landlord_id: Optional[UUID] = None
    tenant_id: Optional[UUID] = None
    status: str
    start_date: Optional[date] = None  # the column is a Date; serialised as YYYY-MM-DD
    rent_amount: Optional[float] = None
    deposit_amount: Optional[float] = None
    charges_amount: Optional[float] = None
    lease_type: Optional[str] = None
    document_present: bool = False  # nothing to sign until the landlord uploads it
    created_at: Optional[datetime] = None
    property_location: Optional[dict] = None  # {lat, lng}

    class Config:
        from_attributes = True


from sqlalchemy.orm import selectinload


def _refuse_furnished_lease_with_missing_items(lease_type: str, property_obj) -> None:
    """Décret 2015-981: a furnished lease cannot be produced for a home whose owner has
    marked a required item absent or not working. Unanswered items do not block here:
    the owner has not said anything is missing."""
    if not LEASE_TYPES.get(lease_type, {}).get("furnished_required"):
        return
    gaps = furnished_gaps(property_obj.walkthrough_answers, bedroom_count(property_obj.room_details))
    if gaps["missing"]:
        items = " ; ".join(FURNISHED_REQUIRED_ITEMS[key] for key in gaps["missing"])
        raise HTTPException(
            status_code=422,
            detail=(
                "Le propriétaire a indiqué absents ou hors d'usage des éléments obligatoires d'un "
                f"logement meublé (décret n° 2015-981) : {items}. Mettez à jour ces réponses ou "
                "choisissez un bail non meublé."
            ),
        )


@router.post("/create")
async def create_lease(
    request: LeaseCreateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Open a lease for the landlord's own PDF, which they add next (`/esign`).
    A lease written on the official model comes from `official_leases.py`.
    """
    # Get application
    result = await db.execute(
        select(Application)
        .where(Application.id == request.application_id)
        # Row lock: a concurrent withdraw waits until this lease is created
        # (or refused), so the approved check below can't go stale.
        .with_for_update()
    )
    application = result.scalar_one_or_none()

    if not application:
        raise HTTPException(status_code=404, detail="Application not found")

    # Get property
    result = await db.execute(
        select(Property).where(Property.id == application.property_id)
    )
    property_obj = result.scalar_one_or_none()

    if not property_obj or property_obj.landlord_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")

    # Identity verification required for legal documents
    if not current_user.identity_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Identity verification required to create leases",
        )

    if property_obj.by_agency:
        agency = await db.scalar(select(Agency).where(Agency.user_id == current_user.id))
        if problem := card_problem(agency):
            raise HTTPException(status_code=403, detail=PROBLEMS_FR[problem])

    # A lease comes from an approved application,
    # never a withdrawn, rejected or still-pending one.
    if application.status != "approved":
        raise HTTPException(status_code=400, detail="Can only create a lease for an approved application")

    _refuse_furnished_lease_with_missing_items(request.lease_type, property_obj)

    # Create lease record
    rent = request.rent_override if request.rent_override is not None else float(property_obj.monthly_rent or 0)
    charges = request.charges_override if request.charges_override is not None else float(property_obj.charges or 0)

    # Deposit — loi 89 art. 22 / loi ELAN art. 25-12. The previous default of
    # `rent * 2` applied a meublé cap to EVERY type: illegal for a bail vide
    # (1 month max) and for a bail mobilité (deposit must be 0). Default from the
    # legal cap for the type, and validate an explicit override against it.
    # `rent` is the hors-charges base (charges are a separate lease column).
    if request.deposit_override is not None:
        deposit = float(request.deposit_override)
        cap_errors = validate_deposit(request.lease_type, deposit, rent)
        if cap_errors:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=" ".join(cap_errors))
    elif request.lease_type in LEASE_TYPES:
        deposit = max_deposit(request.lease_type, rent)
    else:
        # Type outside the legal rule-set (e.g. colocation): no cap is defined,
        # so no default can be justified — require an explicit amount.
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Un dépôt de garantie explicite est requis pour le type de bail « {request.lease_type} ».",
        )

    lease = Lease(
        property_id=application.property_id,
        landlord_id=property_obj.landlord_id,
        tenant_id=application.tenant_id,
        start_date=request.start_date,
        rent_amount=rent,
        deposit_amount=deposit,
        charges_amount=charges,
        lease_type=request.lease_type,
        status="generated",
    )

    db.add(lease)

    # Update application status
    application.status = "lease_created"

    await db.commit()
    await db.refresh(lease)

    return {
        "message": "Lease created successfully",
        "lease_id": str(lease.id),
        "status": lease.status,
    }


def _pdf_response(content: bytes, filename: str) -> Response:
    return Response(
        content=content,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )


async def _stored_lease(lease: Lease) -> bytes:
    """The file the parties sign, or an error if it is gone or no longer the same."""
    try:
        content = await storage.download_file(lease.pdf_path)
    except StorageUnavailableError:
        logger.exception("Storage unavailable for lease %s", lease.id)
        raise HTTPException(status_code=503, detail="Le bail est momentanément indisponible. Réessayez dans un instant.")
    if content is None or esign.compute_document_hash(content) != lease.document_hash:
        logger.error("Stored lease missing or altered, lease %s", lease.id)
        raise HTTPException(status_code=409, detail="Le fichier du bail est introuvable ou a été modifié.")
    return content


@router.get("/{lease_id}/download")
async def download_lease_pdf(
    lease_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Download lease as PDF. Header auth only: a token in the query string would
    leak into browser history, proxy logs and Referer headers.
    """

    # Get lease
    result = await db.execute(select(Lease).where(Lease.id == lease_id))
    lease = result.scalar_one_or_none()

    if not lease:
        raise HTTPException(status_code=404, detail="Lease not found")

    # Get property
    result = await db.execute(select(Property).where(Property.id == lease.property_id))
    property_obj = result.scalar_one_or_none()

    # Verify access
    if (
        property_obj.landlord_id != current_user.id
        and lease.tenant_id != current_user.id
    ):
        raise HTTPException(status_code=403, detail="Not authorized")

    filename = f"Bail_{lease.start_date.strftime('%Y%m%d')}.pdf"

    # The file up for signature is the lease: there is nothing to rebuild without it.
    if not lease.pdf_path or not lease.document_hash:
        raise HTTPException(status_code=409, detail="Ce bail n'a pas encore de document.")
    return _pdf_response(await _stored_lease(lease), filename)


@router.get("/{lease_id}", response_model=LeaseResponse)
async def get_lease(
    lease_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Get generic lease details.
    """
    result = await db.execute(
        select(Lease).options(selectinload(Lease.property)).where(Lease.id == lease_id)
    )
    lease = result.scalar_one_or_none()

    if not lease:
        raise HTTPException(status_code=404, detail="Lease not found")

    prop = lease.property

    # Verify access
    if prop.landlord_id != current_user.id and lease.tenant_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")

    # Construct response manually to inject location
    # (Or rely on Pydantic if we mapped it, but Lease model doesn't have prop_location)

    response = LeaseResponse.model_validate(lease)

    response.property_location = await position_for(db, current_user.id, prop)

    return response


@router.get("/", response_model=List[LeaseResponse])
async def list_leases(
    property_id: Optional[UUID] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    List leases for current user (as landlord or tenant).
    """
    query = select(Lease).options(selectinload(Lease.property))

    if property_id:
        # Verify ownership
        result = await db.execute(select(Property).where(Property.id == property_id))
        prop = result.scalar_one_or_none()
        if not prop or prop.landlord_id != current_user.id:
            raise HTTPException(status_code=403, detail="Not authorized")
        query = query.where(Lease.property_id == property_id)
    else:
        # Get all leases where user is landlord or tenant
        from sqlalchemy import or_

        landlord_props = (
            select(Property.id)
            .where(Property.landlord_id == current_user.id)
            .scalar_subquery()
        )
        query = query.where(
            or_(
                Lease.tenant_id == current_user.id,
                Lease.property_id.in_(landlord_props),
            )
        )

    result = await db.execute(query.order_by(Lease.created_at.desc()))
    leases = result.scalars().all()

    # Construct response list and inject location
    response_list = []
    for lease in leases:
        res = LeaseResponse.model_validate(lease)
        prop = lease.property
        res.property_location = await position_for(db, current_user.id, prop)
        response_list.append(res)

    return response_list
