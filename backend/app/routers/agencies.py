"""An agency's own details, and the admin's decision on them."""

import re
from datetime import date, datetime
from typing import Literal, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy import case, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.rate_limit import limiter
from app.core.timeutils import naive_utcnow
from app.models.agency import Agency
from app.models.property import Property
from app.models.user import User
from app.routers.admin import require_admin
from app.routers.auth import get_current_user
from app.routers.reports import _send
from app.services import listing_closure
from app.services.fr_2ddoc import name_matches_any
from app.services.french_government_api import french_gov_service

router = APIRouter(prefix="/agencies", tags=["Agencies"])


class AgencyDetails(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    siren: str
    card_number: str = Field(min_length=8, max_length=40)
    card_issuer: str = Field(min_length=3, max_length=120)
    card_expires_on: date
    guarantor: str = Field(min_length=3, max_length=300)

    @field_validator("siren")
    @classmethod
    def _nine_digits(cls, value: str) -> str:
        digits = re.sub(r"\s", "", value)
        if not re.fullmatch(r"[0-9]{9}", digits):
            raise ValueError("A SIREN has 9 digits")
        return digits


class AgencyDecision(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    decision: Literal["approved", "refused"]
    submitted_at: datetime  # of the details the admin read
    reason: Optional[str] = Field(None, max_length=2000)


def _shown(agency: Agency) -> dict:
    return {name: getattr(agency, name) for name in (
        "siren", "name", "card_number", "card_issuer", "card_expires_on", "guarantor", "status",
        "decision_reason", "submitted_at", "decided_at")}


def _agency_user(user: User = Depends(get_current_user)) -> User:
    if user.role != "property_manager":
        raise HTTPException(403, "agency_account_needed")
    return user


@router.get("/mine")
async def my_agency(user: User = Depends(_agency_user), db: AsyncSession = Depends(get_db)):
    agency = await db.scalar(select(Agency).where(Agency.user_id == user.id))
    return _shown(agency) if agency else None


@router.put("/mine")
@limiter.limit("10/hour")
async def send_my_agency(request: Request, body: AgencyDetails, user: User = Depends(_agency_user),
                         db: AsyncSession = Depends(get_db)):
    """Any change goes back to an admin. Listings already online stay there meanwhile."""
    if body.card_expires_on < date.today():
        raise HTTPException(422, "agency_card_expired")
    company = await french_gov_service.verify_entity(body.siren)
    if not company.get("valid"):
        known = "not found" in company.get("error", "")
        raise HTTPException(422 if known else 503, "agency_company_unknown" if known else "agency_register_unavailable")
    if not company["is_active"]:
        raise HTTPException(422, "agency_company_closed")

    # Locked: an admin may be deciding on the previous details right now.
    agency = await db.scalar(select(Agency).where(Agency.user_id == user.id).with_for_update())
    if agency is None:
        agency = Agency(user_id=user.id)
        db.add(agency)
        already_waiting = False
    else:
        already_waiting = agency.status == "pending"
    for name, value in body.model_dump().items():
        setattr(agency, name, value)
    directors = [f"{d['prenoms']} {d['nom']}".strip() for d in company["dirigeants"]]
    agency.name = company["denomination"][:255]
    agency.run_by_user = name_matches_any(user.full_name or "", directors)
    agency.status, agency.submitted_at = "pending", naive_utcnow()
    agency.decision_reason = agency.decided_at = agency.decided_by = None
    await db.commit()
    shown = _shown(agency)
    if not already_waiting:
        for admin in (await db.scalars(select(User.email).where(User.role == "admin", User.is_active.is_(True)))).all():
            await _send(admin, "Agence à contrôler / Agency to check — Roomivo",
                        f"{shown['name']} attend votre décision : roomivo.eu/admin/agencies\n\n"
                        f"{shown['name']} is waiting for your decision: roomivo.eu/admin/agencies")
    return shown


@router.get("/admin")
async def list_agencies(_: User = Depends(require_admin), db: AsyncSession = Depends(get_db)):
    waiting_first = case((Agency.status == "pending", 0), else_=1)
    rows = await db.execute(
        select(Agency, User).join(User, User.id == Agency.user_id).where(User.is_active.is_(True))
        .order_by(waiting_first, Agency.submitted_at).limit(200))
    return [{"id": agency.id, **_shown(agency), "run_by_user": agency.run_by_user, "contact_name": user.full_name,
             "contact_email": user.email, "contact_identity_checked": bool(user.identity_verified)}
            for agency, user in rows]


@router.post("/admin/{agency_id}/decision")
async def decide(agency_id: UUID, body: AgencyDecision, admin: User = Depends(require_admin),
                 db: AsyncSession = Depends(get_db)):
    """Refusing an approved agency withdraws the approval and takes its listings offline."""
    if body.decision == "refused" and len(body.reason or "") < 20:
        raise HTTPException(422, "agency_reason_needed")
    agency = await db.scalar(select(Agency).where(Agency.id == agency_id).with_for_update())
    if agency is None:
        raise HTTPException(404, "Agency not found")
    if agency.submitted_at != body.submitted_at:
        raise HTTPException(409, "agency_details_changed")
    if agency.status == body.decision:
        raise HTTPException(409, "agency_already_decided")
    user = await db.get(User, agency.user_id)
    approved = body.decision == "approved"
    if approved and not user.identity_verified:
        raise HTTPException(409, "agency_identity_needed")

    agency.status, agency.decision_reason = body.decision, None if approved else body.reason
    agency.decided_at, agency.decided_by = naive_utcnow(), admin.id
    visits = []
    if not approved:
        for home in await db.scalars(select(Property).where(
                Property.landlord_id == user.id, Property.by_agency.is_(True), Property.status == "active")):
            home.status = "inactive"
            visits += await listing_closure.cancel_visits(db, home)
    await db.commit()

    if approved:
        await _send(
            user.email, "Votre agence est validée / Your agency is approved — Roomivo",
            f"Nous avons contrôlé la carte professionnelle de {agency.name}. Vous pouvez publier vos annonces.\n\n"
            f"We have checked the professional card of {agency.name}. You can now publish your listings.")
    else:
        await _send(
            user.email, "Votre agence n'est pas validée / Your agency is not approved — Roomivo",
            f"Une personne a examiné les informations de {agency.name} et ne peut pas les valider. Les annonces de "
            f"l'agence ne sont pas en ligne.\n\nMotif : {agency.decision_reason}\n\n"
            "Vous pouvez corriger vos informations sur la page Vérifications, ou répondre à cet e-mail pour "
            "contester cette décision.\n\n"
            f"A person reviewed the details of {agency.name} and cannot approve them. The agency's listings are "
            f"not online.\n\nReason: {agency.decision_reason}\n\n"
            "You can correct your details on the Checks page, or reply to this email to contest this decision.")
    await listing_closure.tell_visitors(db, visits)
    return {"id": agency.id, "status": agency.status}
