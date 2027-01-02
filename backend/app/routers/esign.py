"""
E-sign Path B router — landlord uploads their own lease → both verified parties
e-sign → tamper-evident evidence pack. In-house Ed25519 (DOSSIER §0.16, §5.6, §5.7).

Endpoints (all under /esign):
- POST /esign/leases/{id}/document    landlord uploads the lease PDF to be signed
- POST /esign/leases/{id}/sign-code   email the signer a one-time code (step-up)
- POST /esign/leases/{id}/sign        a verified party signs (SG-1, SG-3, consent, code)
- GET  /esign/leases/{id}/status      current signing state (for the UI)
- GET  /esign/leases/{id}/evidence.pdf  signature evidence pack, once fully signed (SG-4)
"""

import hashlib
import hmac
import logging
import secrets
from datetime import datetime, timedelta
from io import BytesIO

from fastapi import (
    APIRouter, Depends, File, HTTPException, Request, Response, UploadFile, status,
)
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from uuid import UUID

from app.core.config import settings
from app.core.database import get_db
from app.core.rate_limit import client_ip, limiter
from app.core.timeutils import utcnow
from app.models.agency import Agency
from app.models.property import Property
from app.models.user import User
from app.models.visits_and_leases import Lease
from app.routers.auth import get_current_user
from app.routers.messages import post_lease_ready_message
from app.services import esign, lease_legality, listing_closure
from app.services.agency_rules import PROBLEMS_FR, card_problem
from app.services.email import email_service
from app.services.lease_document import FILES
from app.services.notification_service import tell_quietly
from app.services.storage import storage, StorageUnavailableError

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/esign", tags=["esign"])

MAX_PDF_MB = 15


async def _get_lease_or_404(lease_id: UUID, db: AsyncSession, lock: bool = False) -> Lease:
    """`lock` makes writers wait for each other: signatures live in one JSON column, so
    two at once would lose one, and a replaced file could inherit the old file's."""
    query = select(Lease).where(Lease.id == lease_id)
    result = await db.execute(query.with_for_update() if lock else query)
    lease = result.scalar_one_or_none()
    if not lease:
        raise HTTPException(status_code=404, detail="Bail introuvable")
    return lease


class SignCodeRequest(BaseModel):
    document_hash: str  # SHA-256 of the file the signer opened


class SignRequest(SignCodeRequest):
    signature_image: str | None = None  # Base64 PNG of a drawn signature
    typed_name: str | None = None       # typed-name signature (alternative to drawn)
    consent: bool = False
    mandate: bool = False               # an agency confirms the owner's written mandate
    code: str | None = None             # one-time code from POST .../sign-code


def _require_document_read(lease: Lease, read_hash: str) -> None:
    """Nobody signs a file they have not opened: the landlord may have replaced it since."""
    if read_hash != lease.document_hash:
        raise HTTPException(
            status_code=409, detail="Le bail a été remplacé depuis votre lecture. Relisez-le avant de signer.")


def _require_signable(lease: Lease) -> None:
    if lease_legality.is_blocked((lease.signature_data or {}).get("legality")):
        raise HTTPException(status_code=409, detail=(
            "Ce bail contient une formulation interdite par la loi : il ne peut pas être signé sur Roomivo sous cette "
            "forme."))


async def tell_ready_to_sign(db: AsyncSession, lease: Lease, post_message: bool) -> None:
    if lease.tenant_id is None:
        return
    await tell_quietly(db, "notify_lease_ready_to_sign", lease.tenant_id, lease.id)
    if post_message:
        await db.refresh(lease)
        await post_lease_ready_message(db, lease)


async def _signs_for_owner(db: AsyncSession, lease: Lease, user: User) -> bool:
    """True when this signer is the agency letting the home. Nobody signs, the tenant
    included, unless that agency is approved with a current card at that moment."""
    if not await db.scalar(select(Property.by_agency).where(Property.id == lease.property_id)):
        return False
    is_agency = user.id == lease.landlord_id
    agency = await db.scalar(select(Agency).where(Agency.user_id == lease.landlord_id).with_for_update(read=True))
    if problem := card_problem(agency):
        raise HTTPException(status_code=403, detail=PROBLEMS_FR[problem] if is_agency else (
            "L'agence n'est pas validée par Roomivo en ce moment : ce bail ne peut pas être signé."))
    return is_agency


# Step-up: signing also needs a one-time code emailed to the signer. Without it
# the session token alone signed a lease, so a script running in the page or a
# stolen access token could sign as the user. Only an HMAC of the code is
# stored, bound to the lease, the signer and the exact document hash.
_STEP_UP_TTL_SECONDS = 600
_STEP_UP_MAX_ATTEMPTS = 5


def _step_up_digest(lease, user_id, code: str) -> str:
    message = f"{lease.id}:{user_id}:{lease.document_hash}:{code}".encode()
    return hmac.new(settings.SECRET_KEY.encode(), message, hashlib.sha256).hexdigest()


@router.post("/leases/{lease_id}/document", status_code=status.HTTP_201_CREATED)
async def upload_lease_document(
    lease_id: UUID,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Landlord uploads their own lease PDF (Path B). We pin its SHA-256 (SG-3 anchor),
    store it, and open the signing round. Roomivo authors no wording (loi 1971 clear);
    the document is recorded as ATTACHED / NOT LEGALITY-VERIFIED.
    """
    lease = await _get_lease_or_404(lease_id, db, lock=True)

    if lease.landlord_id != current_user.id:
        raise HTTPException(status_code=403, detail="Seul le bailleur peut téléverser le document du bail")
    if not current_user.identity_verified:
        raise HTTPException(status_code=403, detail="Vérification d'identité requise pour téléverser un bail")
    if lease.status in ("signed", "cancelled"):
        raise HTTPException(status_code=409, detail="Le bail est déjà signé ou annulé ; le document ne peut être remplacé")

    # Reject oversized uploads BEFORE reading into memory (DoS guard).
    max_bytes = MAX_PDF_MB * 1024 * 1024
    declared_size = getattr(file, "size", None)
    if declared_size is not None and declared_size > max_bytes:
        raise HTTPException(status_code=400, detail=f"Le fichier dépasse la limite de {MAX_PDF_MB} Mo")

    content = await file.read()
    if len(content) > max_bytes:
        raise HTTPException(status_code=400, detail=f"Le fichier dépasse la limite de {MAX_PDF_MB} Mo")
    if not content.startswith(b"%PDF"):
        raise HTTPException(status_code=400, detail="Le document doit être un PDF")

    # Store via the durable storage service (R2 in prod; local fallback in dev).
    try:
        result = await storage.upload_file(
            BytesIO(content),
            filename=f"{lease_id}.pdf",
            content_type="application/pdf",
            folder=f"leases/{lease_id}",
        )
    except Exception:
        logger.exception("Lease document storage failed for lease %s", lease_id)
        raise HTTPException(status_code=500, detail="Impossible d'enregistrer le document")

    # Deterministic legality red-line screen (§5.6). A listed forbidden wording stops the signature.
    legality = lease_legality.screen_lease_pdf(content, amounts={
        "Le loyer": lease.rent_amount, "Le montant des charges": lease.charges_amount,
        "Le dépôt de garantie": lease.deposit_amount}).as_dict()

    # New document → fresh signing round: clear any prior signatures/manifest.
    superseded = [lease.pdf_path, *((lease.terms or {}).get("annexes") or {}).values()]
    # A file that could not be signed was never announced to the tenant.
    first_document = not lease.pdf_path or lease_legality.is_blocked((lease.signature_data or {}).get("legality"))
    lease.terms = lease.template_version = None
    lease.document_hash = esign.compute_document_hash(content)
    lease.document_source = "uploaded"
    lease.pdf_path = result["key"]  # storage key (cloud or local), not a raw path
    lease.signature_data = {"esign_audit": [], "legality": legality}
    lease.landlord_signature = None
    lease.tenant_signature = None
    lease.esign_manifest = None
    lease.status = "awaiting_signatures"

    await db.commit()

    # Best-effort: drop the superseded document so re-uploads don't orphan objects.
    for key in superseded:
        if key and key != result["key"]:
            try:
                await storage.delete_file(key)
            except Exception:
                logger.warning("Could not delete superseded lease document %s", key)

    # Best-effort: nudge the tenant that a lease awaits their signature.
    # The answer is read first: a failed notification rolls back and expires the lease.
    answer = {"lease_id": str(lease.id), "status": lease.status, "document_hash": lease.document_hash}
    if not lease_legality.is_blocked(legality):
        await tell_ready_to_sign(db, lease, post_message=first_document)

    return {
        **answer,
        "legality_status": legality["status"],
        "legality_flags": legality["flags"],
        "legality_notes": legality["notes"],
    }


@router.post("/leases/{lease_id}/sign-code")
@limiter.limit("5/hour")
async def request_sign_code(
    lease_id: UUID,
    body: SignCodeRequest,
    request: Request,  # noqa: ARG001 — consumed by @limiter
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Email the signer a one-time code that /sign requires (step-up)."""
    lease = await _get_lease_or_404(lease_id, db, lock=True)
    allowed, reason = esign.can_sign(current_user, lease)
    if not allowed:
        raise HTTPException(status_code=403, detail=reason)
    if not lease.document_hash or not lease.pdf_path:
        raise HTTPException(status_code=400, detail="Aucun document n'a été téléversé pour signature")
    if lease.status == "signed":
        raise HTTPException(status_code=409, detail="Le bail est déjà entièrement signé")
    _require_document_read(lease, body.document_hash)
    _require_signable(lease)
    await _signs_for_owner(db, lease, current_user)

    party = esign.party_of(current_user, lease)
    code = f"{secrets.randbelow(1_000_000):06d}"
    sig_data = dict(lease.signature_data or {})
    step_up = dict(sig_data.get("step_up") or {})
    step_up[party] = {
        "digest": _step_up_digest(lease, current_user.id, code),
        "expires_at": (utcnow() + timedelta(seconds=_STEP_UP_TTL_SECONDS)).isoformat(),
        "attempts": 0,
    }
    lease.signature_data = {**sig_data, "step_up": step_up}
    await db.commit()

    if not await email_service.send_esign_code(current_user.email, code, current_user.full_name or ""):
        raise HTTPException(status_code=503, detail="Impossible d'envoyer le code ; réessayez dans un instant")
    return {"sent": True, "expires_in": _STEP_UP_TTL_SECONDS}


@router.post("/leases/{lease_id}/sign")
async def sign_lease(
    lease_id: UUID,
    body: SignRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    A verified party signs the uploaded lease. Enforces SG-1 (verified party only),
    SG-3 (document unaltered since upload), and explicit consent. When both parties
    have signed, emits the Ed25519-signed manifest and marks the lease signed (SG-2).
    """
    lease = await _get_lease_or_404(lease_id, db, lock=True)

    # SG-1 — signer must be a verified party.
    allowed, reason = esign.can_sign(current_user, lease)
    if not allowed:
        raise HTTPException(status_code=403, detail=reason)

    if not lease.document_hash or not lease.pdf_path:
        raise HTTPException(status_code=400, detail="Aucun document n'a été téléversé pour signature")
    if lease.status == "signed":
        raise HTTPException(status_code=409, detail="Le bail est déjà entièrement signé")
    _require_document_read(lease, body.document_hash)
    _require_signable(lease)
    if not body.consent:
        raise HTTPException(status_code=400, detail="Le consentement explicite est requis pour signer")
    for_owner = await _signs_for_owner(db, lease, current_user)
    if for_owner and not body.mandate:
        raise HTTPException(status_code=400, detail="Confirmez que le propriétaire vous a donné par écrit le mandat de "
                                                    "signer ce bail")
    if not body.signature_image and not body.typed_name:
        raise HTTPException(status_code=400, detail="Une signature manuscrite ou saisie est requise")
    # Bound the signature inputs — a drawn PNG is small; reject oversized payloads.
    if body.signature_image and len(body.signature_image) > 1_500_000:
        raise HTTPException(status_code=400, detail="L'image de signature est trop volumineuse")
    if body.typed_name and len(body.typed_name) > 200:
        raise HTTPException(status_code=400, detail="Le nom saisi est trop long")

    # SG-3 — re-read the stored document and recompute its hash; reject if altered.
    # A transient storage failure (503) must NOT be reported as a missing/tampered
    # document (409) — they are semantically opposite for a signing flow.
    try:
        stored = await storage.download_file(lease.pdf_path)
    except StorageUnavailableError:
        logger.exception("Storage unavailable during SG-3 re-check, lease %s", lease_id)
        raise HTTPException(
            status_code=503,
            detail="Le stockage du document est temporairement indisponible. Réessayez dans un instant.",
        )
    if stored is None:
        logger.error("SG-3: stored lease document is gone, lease %s key %s", lease_id, lease.pdf_path)
        raise HTTPException(status_code=409, detail="Le document signé est introuvable et ne peut être vérifié")
    current_hash = esign.compute_document_hash(stored)
    if current_hash != lease.document_hash:
        raise HTTPException(status_code=409, detail="Le document a été modifié depuis le téléversement ; signature bloquée")

    party = esign.party_of(current_user, lease)
    if party is None:  # already guaranteed by can_sign(); keeps the contract explicit
        raise HTTPException(status_code=403, detail="Non autorisé")
    sig_data = lease.signature_data or {}
    audit = list(sig_data.get("esign_audit", []))
    legality = sig_data.get("legality")  # recorded at upload — preserved through signing
    if any(e.get("party") == party for e in audit):
        raise HTTPException(status_code=409, detail="Cette partie a déjà signé")

    # Step-up: the emailed one-time code. A failed or expired attempt is persisted
    # before refusing, so the attempt limit holds across requests.
    step_up = dict(sig_data.get("step_up") or {})
    pending = step_up.get(party)
    if not body.code or not pending:
        raise HTTPException(status_code=400, detail="Un code de confirmation envoyé par e-mail est requis pour signer")
    if pending["attempts"] >= _STEP_UP_MAX_ATTEMPTS or utcnow() > datetime.fromisoformat(pending["expires_at"]):
        step_up.pop(party)
        lease.signature_data = {**sig_data, "step_up": step_up}
        await db.commit()
        raise HTTPException(status_code=400, detail="Ce code a expiré ; demandez-en un nouveau")
    if not hmac.compare_digest(pending["digest"], _step_up_digest(lease, current_user.id, body.code.strip())):
        step_up[party] = {**pending, "attempts": pending["attempts"] + 1}
        lease.signature_data = {**sig_data, "step_up": step_up}
        await db.commit()
        raise HTTPException(status_code=400, detail="Code de confirmation incorrect")
    step_up.pop(party)  # single use

    audit.append(esign.build_audit_entry(
        party,
        current_user,
        ip=client_ip(request),  # sealed into the signed manifest — must not be client-forgeable
        user_agent=request.headers.get("user-agent"),
        consent="Je consens à signer électroniquement ce bail (eIDAS)."
                + (" Je signe au nom du propriétaire, qui m'en a donné le mandat par écrit." if for_owner else ""),
        step_up="email_code",
        for_owner=for_owner,
    ))

    # Persist the visible signature into the party's column.
    sig_value = body.signature_image or f"typed:{body.typed_name}"
    if party == "landlord":
        lease.landlord_signature = sig_value
    else:
        lease.tenant_signature = sig_value

    lease.signature_data = {"esign_audit": audit, "legality": legality, "step_up": step_up}

    finalised = esign.is_fully_signed(audit, lease)
    if finalised:
        manifest = esign.sign_manifest(
            esign.build_manifest(lease, lease.document_hash, audit, legality=legality)
        )
        lease.esign_manifest = manifest
        lease.status = "signed"

    # The home is let: take it offline. A shared home stays up for its other rooms.
    applicants, visits, title = [], [], ""
    if finalised:
        listing = await listing_closure.lock_listing(db, lease.property_id)
        if listing and not listing.is_colocation:
            title = str(listing.title)
            if listing.status == "active":
                listing.status = "rented"
            applicants = await listing_closure.close_applications(db, listing.id, keep_tenant_id=lease.tenant_id)
            visits = await listing_closure.cancel_visits(db, listing, keep_tenant_id=lease.tenant_id)

    await db.commit()

    if finalised:
        # Best-effort: tell both parties the lease is signed and proof is ready.
        # (The "ready to sign" nudge already went to the tenant at upload time.)
        for recipient_id in (lease.landlord_id, lease.tenant_id):
            if recipient_id is not None:
                await tell_quietly(db, "notify_lease_fully_signed", recipient_id, lease.id)

    response = {
        "lease_id": str(lease.id),
        "status": lease.status,
        "signed_parties": [e["party"] for e in audit],
        "fully_signed": finalised,
    }
    if not finalised:
        other_party = lease.tenant_id if party == "landlord" else lease.landlord_id
        await tell_quietly(db, "notify_lease_your_turn", other_party, lease_id)
    await listing_closure.tell_applicants(db, applicants, title)
    await listing_closure.tell_visitors(db, visits)
    return response


@router.get("/leases/{lease_id}/status")
async def esign_status(
    lease_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Signing state for the two parties to drive the UI."""
    lease = await _get_lease_or_404(lease_id, db)
    your_party = esign.party_of(current_user, lease)
    if your_party is None:
        raise HTTPException(status_code=403, detail="Non autorisé")

    sig_data = lease.signature_data or {}
    audit = sig_data.get("esign_audit", [])
    legality = sig_data.get("legality") or {}
    signed_parties = [e["party"] for e in audit]
    return {
        "lease_id": str(lease.id),
        "status": lease.status,
        "your_party": your_party,
        "for_owner": your_party == "landlord" and bool(
            await db.scalar(select(Property.by_agency).where(Property.id == lease.property_id))),
        "you_signed": your_party in signed_parties,
        "document_present": bool(lease.document_hash),
        "document_hash": lease.document_hash,
        "document_source": lease.document_source,
        "lease_type": lease.lease_type,
        "files": [kind for kind in FILES if kind in ((lease.terms or {}).get("annexes") or {})],
        "reports_missing": (lease.terms or {}).get("missing", []),
        "legality_status": legality.get("status"),
        "legality_flags": legality.get("flags", []),
        "legality_notes": legality.get("notes", []),
        "blocked": legality.get("blocked", []) if lease_legality.is_blocked(legality) else [],
        "review": legality.get("review"),
        "signed_parties": signed_parties,
        "fully_signed": lease.status == "signed",
    }


@router.get("/leases/{lease_id}/evidence.pdf")
async def esign_evidence(
    lease_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """SG-4 — the watermarked signature evidence pack, once both parties have signed."""
    lease = await _get_lease_or_404(lease_id, db)
    if esign.party_of(current_user, lease) is None:
        raise HTTPException(status_code=403, detail="Non autorisé")
    if lease.status != "signed" or not lease.esign_manifest:
        raise HTTPException(status_code=409, detail="Le bail n'est pas encore entièrement signé")

    # Defensive: the manifest is a dispute artifact — refuse to emit a pack whose
    # stored signature no longer verifies (DB tamper / key mismatch).
    if not esign.verify_manifest(lease.esign_manifest):
        raise HTTPException(status_code=409, detail="La vérification du procès-verbal de signature a échoué")

    pdf_bytes = esign.export_signature_evidence_pdf(lease.esign_manifest)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=Roomivo_signature_{lease.id}.pdf"},
    )
