"""The control panel: the emailed code, figures, accounts, listings and the log.

Left out on purpose: private messages, documents, and passing a check or signing for someone.
"""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from pydantic import BaseModel, Field
from sqlalchemy import String, cast, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db
from app.core.rate_limit import limiter
from app.models.admin_action import AdminAction
from app.models.agency import Agency
from app.models.content_report import ContentReport
from app.models.dispute import Dispute, DisputeStatus
from app.models.property import Property
from app.models.user import User
from app.models.visits_and_leases import Lease
from app.routers.admin import require_admin
from app.routers.auth import get_current_user
from app.routers.lease_reviews import WAITING
from app.routers.reports import _send
from app.services import admin_access, listing_closure

router = APIRouter(prefix="/admin", tags=["Admin"])

# Set by account deletion only. The address can't tell: anyone may sign up with one that looks erased.
_KEPT = or_(User.is_active.is_(True), func.coalesce(User.identity_status, "") != "deleted")


class Code(BaseModel):
    code: str = Field(pattern=r"^\d{6}$")


class Reason(BaseModel):
    reason: str = Field(min_length=20, max_length=3000)


def _admin_account(user: User = Depends(get_current_user)) -> User:
    if not admin_access.is_admin_account(user):
        raise HTTPException(403, "Admin access required")
    return user


@router.get("/access")
async def access(request: Request, admin: User = Depends(_admin_account)):
    return {"open": admin_access.has_pass(request, admin)}


@router.post("/access/code")
@limiter.limit("5/minute")
async def send_code(request: Request, admin: User = Depends(_admin_account)):
    if not await admin_access.send_code(admin):
        raise HTTPException(503, "admin_code_not_sent")
    return {"sent": True}


@router.post("/access")
@limiter.limit("10/minute")
async def open_access(request: Request, body: Code, response: Response, admin: User = Depends(_admin_account),
                      db: AsyncSession = Depends(get_db)):
    if not await admin_access.check_code(admin, body.code):
        raise HTTPException(400, "admin_code_wrong")
    admin_access.note(db, admin, "signed_in")
    await db.commit()
    response.set_cookie(
        admin_access.COOKIE, admin_access.new_pass(admin), max_age=admin_access.PASS_HOURS * 3600,
        httponly=True, secure=True, samesite="none",
        domain=settings.COOKIE_DOMAIN if settings.ENVIRONMENT == "production" else None)
    return {"open": True}


@router.get("/overview")
async def overview(_: User = Depends(require_admin), db: AsyncSession = Depends(get_db)):
    async def counts(column, *where):
        rows = await db.execute(select(cast(column, String), func.count()).where(*where).group_by(column))
        return {name: number for name, number in rows}

    async def count(model, *where):
        return await db.scalar(select(func.count()).select_from(model).where(*where))

    return {
        "accounts": await counts(User.role, _KEPT),
        "suspended": await count(User, User.is_active.is_(False), _KEPT),
        "listings": await counts(Property.status, Property.status != "deleted"),
        "reports_waiting": await count(ContentReport, ContentReport.status == "received"),
        "agencies_waiting": await count(Agency, Agency.status == "pending"),
        "lease_reviews_waiting": await count(Lease, *WAITING),
        "incidents_open": await count(Dispute, Dispute.status != DisputeStatus.CLOSED),
    }


def _utc(moment) -> str | None:
    return moment and moment.isoformat() + "Z"


def _contains(text: str) -> str:
    return "%" + text.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"


@router.get("/accounts")
async def find_accounts(q: str = Query(min_length=3, max_length=200), _: User = Depends(require_admin),
                        db: AsyncSession = Depends(get_db)):
    people = await db.scalars(
        select(User).where(or_(User.email.ilike(_contains(q)), User.full_name.ilike(_contains(q)),
                               cast(User.id, String) == q.strip()), _KEPT)
        .order_by(User.created_at.desc()).limit(50))
    return [{"id": str(p.id), "name": p.full_name, "email": p.email, "role": p.role, "active": p.is_active,
             "email_confirmed": bool(p.email_verified), "identity_checked": bool(p.identity_verified),
             "joined": _utc(p.created_at), "admin": admin_access.is_admin_account(p)} for p in people]


async def _account(db: AsyncSession, user_id: UUID) -> User:
    person = await db.scalar(select(User).where(User.id == user_id, _KEPT).with_for_update())
    if person is None:
        raise HTTPException(404, "account_not_found")
    return person


@router.post("/accounts/{user_id}/suspend")
async def suspend(user_id: UUID, body: Reason, admin: User = Depends(require_admin),
                  db: AsyncSession = Depends(get_db)):
    """Signs the person out, blocks sign-in, takes their listings offline, and tells them why (DSA art. 17)."""
    person = await _account(db, user_id)
    if admin_access.is_admin_account(person):
        raise HTTPException(409, "account_is_admin")
    if not person.is_active:
        raise HTTPException(409, "account_already_suspended")
    reason = body.reason.strip()
    person.is_active = False
    person.refresh_token_version = (person.refresh_token_version or 1) + 1
    visits = []
    for home in (await db.scalars(select(Property).where(
            Property.landlord_id == person.id, Property.status == "active").with_for_update())).all():
        home.status = "inactive"
        visits += await listing_closure.cancel_visits(db, home)
    admin_access.note(db, admin, "account_suspended", person.id, reason)
    email = person.email
    await db.commit()
    await _send(
        email, "Votre compte est suspendu / Your account is suspended — Roomivo",
        "Votre compte Roomivo est suspendu : vous ne pouvez plus vous connecter et vos annonces ne sont plus en ligne. "
        "Une personne a pris cette décision, sans outil automatisé.\n\n"
        f"Motif : {reason}\n\n"
        "Pour la contester, ou pour obtenir ou faire supprimer vos données, répondez à cet e-mail ou écrivez à "
        "contact@roomivo.eu : une personne réexaminera la décision. Vous pouvez aussi saisir la justice.\n\n"
        "Your Roomivo account is suspended: you can no longer sign in and your listings are offline. "
        "A person took this decision, without an automated tool.\n\n"
        f"Reason: {reason}\n\n"
        "To contest it, or to get or delete your data, reply to this email or write to contact@roomivo.eu: "
        "a person will review the decision. You may also go to court.")
    await listing_closure.tell_visitors(db, visits)
    return {"active": False}


@router.post("/accounts/{user_id}/restore")
async def restore(user_id: UUID, body: Reason, admin: User = Depends(require_admin),
                  db: AsyncSession = Depends(get_db)):
    person = await _account(db, user_id)
    if person.is_active:
        raise HTTPException(409, "account_not_suspended")
    person.is_active = True
    admin_access.note(db, admin, "account_restored", person.id, body.reason.strip())
    email = person.email
    await db.commit()
    await _send(
        email, "Votre compte est rétabli / Your account is restored — Roomivo",
        "Vous pouvez de nouveau vous connecter à Roomivo. Si vous aviez des annonces en ligne, publiez-les à nouveau "
        "depuis « Mes biens ».\n\n"
        "You can sign in to Roomivo again. If you had listings online, publish them again from \"My places\".")
    return {"active": True}


@router.get("/listings")
async def find_listings(q: str = Query(min_length=3, max_length=200), _: User = Depends(require_admin),
                        db: AsyncSession = Depends(get_db)):
    rows = await db.execute(
        select(Property, User.email).join(User, User.id == Property.landlord_id)
        .where(Property.status != "deleted", or_(
            Property.title.ilike(_contains(q)), Property.city.ilike(_contains(q)), User.email.ilike(_contains(q)),
            cast(Property.id, String) == q.strip()))
        .order_by(Property.created_at.desc()).limit(50))
    return [{"id": str(p.id), "title": p.title, "city": p.city, "status": p.status, "owner_email": email} for p, email in rows]


@router.get("/log")
async def log(_: User = Depends(require_admin), db: AsyncSession = Depends(get_db)):
    rows = await db.execute(
        select(AdminAction, User.email).outerjoin(User, User.id == AdminAction.admin_id)
        .order_by(AdminAction.created_at.desc()).limit(200))
    return [{"id": str(a.id), "admin": email, "action": a.action, "target_id": a.target_id, "reason": a.reason,
             "created_at": _utc(a.created_at)} for a, email in rows]
