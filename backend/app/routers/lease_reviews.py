"""A landlord's own lease stopped by a listed forbidden wording: they report a mistake, a person decides.

The person only says whether the sentence imposes the listed wording or rules it out ("le bailleur
ne peut pas facturer de frais de quittance"). They give no opinion on the lease, suggest no
wording and never open the document: that would be legal advice (loi 1971 art. 54).
"""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.rate_limit import limiter
from app.models.user import User
from app.models.visits_and_leases import Lease
from app.routers.admin import require_admin
from app.routers.auth import get_current_user
from app.routers.esign import _get_lease_or_404, tell_ready_to_sign
from app.routers.reports import _send, tell_admins
from app.services import admin_access, lease_legality

router = APIRouter(tags=["Lease reviews"])

WAITING = (Lease.signature_data["legality"]["review"].astext == "asked", Lease.status.notin_(("signed", "cancelled")))


class ReadingDecision(BaseModel):
    misread: bool  # the sentence does not impose the listed wording
    document_hash: str  # the landlord may have replaced the file since


def _set_review(lease: Lease, review: str) -> None:
    data = lease.signature_data or {}
    lease.signature_data = {**data, "legality": {**data["legality"], "review": review}}


@router.post("/esign/leases/{lease_id}/reading-error")
@limiter.limit("5/hour")
async def report_reading_error(request: Request, lease_id: UUID, user: User = Depends(get_current_user),
                               db: AsyncSession = Depends(get_db)):
    lease = await _get_lease_or_404(lease_id, db, lock=True)
    if lease.landlord_id != user.id:
        raise HTTPException(403, "Non autorisé")
    legality = (lease.signature_data or {}).get("legality")
    if lease.status in ("signed", "cancelled") or not lease_legality.is_blocked(legality) or legality.get("review"):
        raise HTTPException(409, "Il n'y a pas de passage à relire pour ce bail.")
    if len(legality["blocked"]) >= lease_legality.MAX_PASSAGES:
        raise HTTPException(409, "Trop de passages sont concernés pour une relecture. Ajoutez un document corrigé.")
    _set_review(lease, "asked")
    await db.commit()
    await tell_admins(db, "Passage de bail à relire / Lease passage to check — Roomivo",
                      "Un propriétaire signale une erreur : roomivo.eu/admin/lease-reviews\n\n"
                      "A landlord reports a mistake: roomivo.eu/admin/lease-reviews")
    return {"review": "asked"}


@router.get("/admin/lease-reviews")
async def passages_to_check(_: User = Depends(require_admin), db: AsyncSession = Depends(get_db)):
    leases = (await db.scalars(
        select(Lease).where(*WAITING).order_by(Lease.created_at))).all()
    return [{"lease_id": str(lease.id), "document_hash": lease.document_hash,
             "passages": lease.signature_data["legality"]["blocked"]} for lease in leases]


@router.post("/admin/lease-reviews/{lease_id}")
async def decide(lease_id: UUID, body: ReadingDecision, admin: User = Depends(require_admin),
                 db: AsyncSession = Depends(get_db)):
    lease = await _get_lease_or_404(lease_id, db, lock=True)
    legality = (lease.signature_data or {}).get("legality") or {}
    if (legality.get("review") != "asked" or lease.status in ("signed", "cancelled")
            or lease.document_hash != body.document_hash):
        raise HTTPException(409, "lease_review_not_waiting")
    _set_review(lease, "lifted" if body.misread else "kept")
    admin_access.note(db, admin, "lease_passage_misread" if body.misread else "lease_passage_confirmed", lease.id)
    email = await db.scalar(select(User.email).where(User.id == lease.landlord_id))
    await db.commit()
    page = f"roomivo.eu/leases/{lease_id}/sign"
    if body.misread:
        await _send(email, "Votre bail peut être signé / Your lease can be signed — Roomivo",
                    "Une personne a relu le passage : il n'impose pas la clause relevée. Vous pouvez signer : " + page + "\n\n"
                    "A person read the passage again: it does not impose the clause we found. You can sign: " + page)
        await tell_ready_to_sign(db, lease, post_message=True)
    else:
        await _send(email, "Votre bail reste à corriger / Your lease still needs a correction — Roomivo",
                    "Une personne a relu le passage : il impose bien la clause relevée. Ce bail ne peut pas être signé sur "
                    "Roomivo sous cette forme. Vous pouvez ajouter un document corrigé, utiliser le bail officiel ou signer "
                    "ailleurs. Ce n'est pas un avis juridique. " + page + "\n\n"
                    "A person read the passage again: it does impose the clause we found. This lease cannot be signed on "
                    "Roomivo as it is. You can add a corrected document, use the official lease or sign elsewhere. This is "
                    "not legal advice. " + page)
    return {"review": "lifted" if body.misread else "kept"}
