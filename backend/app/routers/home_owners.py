"""
Who owns a home. Written with the listing, read only here: a listing is public, and
this is for its landlord alone.
"""

from typing import Annotated, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Path, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.rate_limit import limiter
from app.models.property import Property
from app.models.user import User
from app.routers.auth import get_current_user
from app.services.fr_2ddoc import name_matches_any
from app.services.french_government_api import french_gov_service

router = APIRouter(prefix="/home-owners", tags=["Home owners"])


@router.get("")
async def my_answer(property_id: Optional[UUID] = None, user: User = Depends(get_current_user),
                    db: AsyncSession = Depends(get_db)):
    """The answer given for this home, or for the landlord's latest one, to start the next from."""
    query = select(Property.owner).where(Property.landlord_id == user.id, Property.by_agency.is_(False))
    if property_id:
        query = query.where(Property.id == property_id)
    else:
        query = query.where(Property.owner.is_not(None)).order_by(Property.created_at.desc())
    return {"owner": await db.scalar(query.limit(1))}


@router.get("/company/{siren}")
@limiter.limit("30/hour")
async def company(request: Request, siren: Annotated[str, Path(pattern=r"^[0-9]{9}$")],  # noqa: ARG001 (read by @limiter)
                  user: User = Depends(get_current_user)):
    """The company's name in the public register, and whether this person is among its directors."""
    found = await french_gov_service.verify_entity(siren)
    if not found.get("valid"):
        unknown = "not found" in found.get("error", "")
        raise HTTPException(404 if unknown else 503, "company_unknown" if unknown else "company_register_unavailable")
    directors = [f"{d['prenoms']} {d['nom']}".strip() for d in found["dirigeants"]]
    return {"name": found["denomination"], "active": found["is_active"],
            "you_run_it": name_matches_any(user.full_name or "", directors)}
