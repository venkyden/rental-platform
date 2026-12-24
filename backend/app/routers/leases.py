"""
Leases Router - Lease Generation and Management.
Provides endpoints for generating, downloading, and managing lease documents.
"""

import logging
import os
import tempfile
from datetime import date, datetime
from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status
from fastapi.responses import HTMLResponse
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.application import Application
from app.models.property import Property
from app.models.user import User
from app.models.visits_and_leases import Lease
from app.routers.auth import get_current_user
from app.services import esign
from app.services.lease_generator import lease_generator
from app.services.lease_rules import FURNISHED_REQUIRED_ITEMS, LEASE_TYPES, max_deposit, validate_deposit
from app.services.storage import storage, StorageUnavailableError
from app.services.walkthrough_catalogue import bedroom_count, furnished_gaps

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/leases", tags=["leases"])


class LeaseGenerateRequest(BaseModel):
    application_id: UUID
    lease_type: str = "meuble"  # meuble, colocation, code_civil, simple
    start_date: str  # YYYY-MM-DD
    duration_months: int = 12
    rent_override: Optional[float] = None
    charges_override: Optional[float] = None
    deposit_override: Optional[float] = None
    guarantor_name: Optional[str] = None
    landlord_signature: Optional[str] = None  # Base64 PNG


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


@router.post("/generate", response_class=HTMLResponse)
async def generate_lease(
    request: LeaseGenerateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Generate a lease document for an approved application.
    Returns HTML that can be previewed or converted to PDF.
    """
    # Get application
    result = await db.execute(
        select(Application).where(Application.id == request.application_id)
    )
    application = result.scalar_one_or_none()

    if not application:
        raise HTTPException(status_code=404, detail="Application not found")

    if application.status != "approved":
        raise HTTPException(
            status_code=400, detail="Can only generate lease for approved applications"
        )

    # Get property
    result = await db.execute(
        select(Property).where(Property.id == application.property_id)
    )
    property_obj = result.scalar_one_or_none()

    if not property_obj:
        raise HTTPException(status_code=404, detail="Property not found")

    # Verify current user is landlord
    if property_obj.landlord_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")

    # Identity verification required for legal documents
    if not current_user.identity_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Identity verification required to generate leases",
        )

    # Get tenant
    result = await db.execute(select(User).where(User.id == application.tenant_id))
    tenant = result.scalar_one_or_none()

    if not tenant:
        raise HTTPException(status_code=404, detail="Tenant not found")

    _refuse_furnished_lease_with_missing_items(request.lease_type, property_obj)

    # Generate HTML
    rent = request.rent_override if request.rent_override is not None else float(property_obj.monthly_rent or 0)
    charges = request.charges_override if request.charges_override is not None else float(property_obj.charges or 0)
    deposit = request.deposit_override

    try:
        html = lease_generator.generate_html(
            property=property_obj,
            landlord=current_user,
            tenant=tenant,
            start_date=request.start_date,
            rent=rent,
            lease_type=request.lease_type,
            deposit=deposit,
            charges=charges,
            duration_months=request.duration_months,
            guarantor_name=request.guarantor_name,
            landlord_signature=request.landlord_signature,
        )
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))

    return HTMLResponse(content=html)


@router.post("/create")
async def create_lease(
    request: LeaseGenerateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Create a lease record in the database.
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

    # Same rule as /leases/generate: a lease comes from an approved application,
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
        start_date=datetime.strptime(request.start_date, "%Y-%m-%d").date(),
        rent_amount=rent,
        deposit_amount=deposit,
        charges_amount=charges,
        lease_type=request.lease_type,
        status="generated",
        landlord_signature=request.landlord_signature,
    )

    db.add(lease)

    # Update application status
    application.status = "lease_created"

    await db.commit()
    await db.refresh(lease)

    response = {
        "message": "Lease created successfully",
        "lease_id": str(lease.id),
        "status": lease.status,
    }
    from app.routers.messages import post_lease_ready_message
    await post_lease_ready_message(db, lease)
    return response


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

    # Once a file is up for signature, that exact file is the lease: never rebuild one.
    if lease.pdf_path and lease.document_hash:
        return _pdf_response(await _stored_lease(lease), filename)

    # Get landlord
    landlord_result = await db.execute(
        select(User).where(User.id == property_obj.landlord_id)
    )
    landlord = landlord_result.scalar_one()

    tenant_result = await db.execute(select(User).where(User.id == lease.tenant_id))
    tenant = tenant_result.scalar_one()

    # Generate PDF
    with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as tmp:
        tmp_path = tmp.name

    try:
        lease_generator.generate_pdf(
            property=property_obj,
            landlord=landlord,
            tenant=tenant,
            start_date=lease.start_date.strftime("%Y-%m-%d"),
            rent=float(lease.rent_amount or 0),
            output_path=tmp_path,
            lease_type=lease.lease_type or "meuble",
            deposit=float(lease.deposit_amount or 0),
            charges=float(lease.charges_amount or 0),
        )

        with open(tmp_path, "rb") as f:
            pdf_content = f.read()

        os.remove(tmp_path)

        return _pdf_response(pdf_content, filename)
    except ValueError as e:
        # unsupported/blocked lease type (e.g. bail mobilité, art. 25-13) — client error
        if os.path.exists(tmp_path):
            os.remove(tmp_path)
        raise HTTPException(status_code=400, detail=str(e))
    except Exception:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)
        logger.exception("Lease PDF generation failed for lease %s", lease_id)
        raise HTTPException(status_code=500, detail="Failed to generate PDF")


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

    if prop and prop.latitude and prop.longitude:
        response.property_location = {
            "lat": float(prop.latitude),
            "lng": float(prop.longitude),
        }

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
        if prop and prop.latitude and prop.longitude:
            res.property_location = {
                "lat": float(prop.latitude),
                "lng": float(prop.longitude),
            }
        response_list.append(res)

    return response_list
