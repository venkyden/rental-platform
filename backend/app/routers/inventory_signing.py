"""
Locking, reading, signing and completing an inventory. The rules are the lease's
(routers/esign.py): a checked identity, the exact file opened, a code sent by email,
and one record per signer sealed with Roomivo's key once both have signed.
"""

import asyncio
import hmac
import logging
import os
import secrets
from datetime import date, datetime, timedelta
from io import BytesIO
from uuid import UUID, uuid4
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.rate_limit import client_ip, limiter
from app.core.timeutils import naive_utcnow, utcnow
from app.models.inventory import Inventory, InventoryStatus, InventoryType
from app.models.inventory_schemas import AdditionAnswer, AdditionRequest, CodeRequest, Details, SignRequest
from app.models.user import User
from app.routers.auth import get_current_user
from app.routers.esign import _STEP_UP_MAX_ATTEMPTS as MAX_ATTEMPTS
from app.routers.esign import _STEP_UP_TTL_SECONDS as CODE_LIFE
from app.routers.esign import _step_up_digest as digest_of
from app.routers.inventory import load, move_in_of, shown_again, stored
from app.services import esign, inventory_document
from app.services.email import email_service
from app.services.notification_service import tell_about_inventory
from app.services.storage import storage

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/inventory", tags=["Inventory"])

ADDITION_DAYS = 10  # loi n° 89-462, article 3-2
MAX_ADDITIONS = 30
DISCLAIMER = (
    "Signatures électroniques simples (eIDAS) recueillies par Roomivo, qui a contrôlé l'identité des signataires. "
    "Les constatations et les photos sont celles des parties : Roomivo n'a pas visité le logement. "
    "Ne constitue pas une signature électronique qualifiée.")


def _other(report: Inventory, party: str) -> UUID | None:
    return report.lease.tenant_id if party == "landlord" else report.lease.landlord_id


def _paris_today() -> date:
    return utcnow().astimezone(ZoneInfo("Europe/Paris")).date()


def problems_of(report: Inventory) -> list[str]:
    """What the law asks for and is still missing, by name; the page puts it in words."""
    details = Details(**(report.details or {}))
    leaving = report.type == InventoryType.MOVE_OUT
    checks = {
        "visit_date": details.visit_date is None,
        "visit_date_future": details.visit_date is not None and details.visit_date > _paris_today(),
        "landlord_address": len(details.landlord_address) < 5,
        "meters": not details.no_meters and (not details.meters or any(not m.reading for m in details.meters)),
        "keys": not details.keys or any(not key.what or key.count is None for key in details.keys),
        "conditions": not report.items or any(item.condition is None for item in report.items),
        "tenant_new_address": leaving and len(details.tenant_new_address) < 5,
        "entry_date": leaving and details.entry_date is None,
        "entry_date_after": bool(leaving and details.entry_date and details.visit_date
                                 and details.entry_date > details.visit_date),
    }
    return [name for name, missing in checks.items() if missing]


@router.post("/{inventory_id}/finish")
async def finish(inventory_id: UUID, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    """Write the file both will sign. From here the form is closed, unless someone reopens it."""
    report, party = await load(db, inventory_id, user, lock=True)
    if report.document_hash or report.status != InventoryStatus.DRAFT:
        raise HTTPException(status_code=409, detail="inventory_locked")
    if report.lease.tenant is None:
        raise HTTPException(status_code=409, detail="inventory_lease_not_signed")
    problems = problems_of(report)
    if problems:
        raise HTTPException(status_code=422, detail={"code": "inventory_incomplete", "problems": problems})

    entry = await move_in_of(db, report)
    photos = {photo["id"]: await stored(photo["storage_key"]) for item in report.items for photo in item.photos or []}
    content = await asyncio.to_thread(inventory_document.build, report, entry, photos)
    try:
        kept = await storage.upload_file(BytesIO(content), filename="etat-des-lieux.pdf",
                                         content_type="application/pdf", folder=f"inventories/{report.id}")
    except Exception as error:
        logger.exception("Inventory storage failed")
        raise HTTPException(status_code=503, detail="inventory_not_saved") from error
    report.document_key, report.document_hash = kept["key"], esign.compute_document_hash(content)
    report.date = datetime.combine(Details(**report.details).visit_date, datetime.min.time())
    recipient = _other(report, party)
    await db.commit()
    await tell_about_inventory(db, "inventory_ready", recipient, inventory_id)
    return await shown_again(db, inventory_id, user)


@router.post("/{inventory_id}/reopen")
async def reopen(inventory_id: UUID, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    """Either party can correct it until both have signed; a signature given is cancelled."""
    report, party = await load(db, inventory_id, user, lock=True)
    if report.status == InventoryStatus.COMPLETED:
        raise HTTPException(status_code=409, detail="inventory_signed")
    old, recipient, was_ready = report.document_key, _other(report, party), bool(report.document_hash)
    report.document_key = report.document_hash = report.step_up = None
    report.signature_landlord = report.signature_tenant = None
    report.status = InventoryStatus.DRAFT
    report.version += 1
    await db.commit()
    if old:
        await storage.purge_object(old, "inventory_reopened")
    if was_ready:
        await tell_about_inventory(db, "inventory_reopened", recipient, inventory_id)
    return await shown_again(db, inventory_id, user)


@router.get("/{inventory_id}/document.pdf")
async def read_document(inventory_id: UUID, original: bool = False, user: User = Depends(get_current_user),
                        db: AsyncSession = Depends(get_db)):
    """The file to sign, then the signed copy. `original`: the file as signed, to check its fingerprint."""
    report, _ = await load(db, inventory_id, user)
    content = await _signed_file(report)
    if report.manifest and not original:
        if not esign.verify_manifest(report.manifest, current_document_hash=report.document_hash):
            raise HTTPException(status_code=409, detail="file_missing")
        content = await asyncio.to_thread(inventory_document.signed_copy, report, content)
    return Response(content, media_type="application/pdf",
                    headers={"Content-Disposition": "attachment; filename=etat-des-lieux.pdf"})


async def _signed_file(report: Inventory) -> bytes:
    if not report.document_key:
        raise HTTPException(status_code=409, detail="inventory_not_ready")
    content = await stored(report.document_key)
    if esign.compute_document_hash(content) != report.document_hash:
        logger.error("Stored inventory altered, inventory %s", report.id)
        raise HTTPException(status_code=409, detail="file_missing")
    return content


async def _signer(db: AsyncSession, inventory_id: UUID, user: User, read_hash: str) -> tuple[Inventory, str]:
    """The report, if this person may sign it now and has opened this very file."""
    report, party = await load(db, inventory_id, user, lock=True)
    if not esign.can_sign(user, report.lease)[0]:
        raise HTTPException(status_code=403, detail="inventory_identity_needed")
    if report.status == InventoryStatus.COMPLETED or getattr(report, f"signature_{party}"):
        raise HTTPException(status_code=409, detail="inventory_signed")
    if not report.document_hash or read_hash != report.document_hash:
        raise HTTPException(status_code=409, detail="inventory_changed")
    return report, party


@router.post("/{inventory_id}/sign-code")
@limiter.limit("10/hour")
async def send_code(inventory_id: UUID, body: CodeRequest, request: Request,  # noqa: ARG001 (consumed by @limiter)
                    user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    report, party = await _signer(db, inventory_id, user, body.document_hash)
    code = f"{secrets.randbelow(1_000_000):06d}"
    report.step_up = {**(report.step_up or {}), party: {
        "digest": digest_of(report, user.id, code), "attempts": 0,
        "expires_at": (utcnow() + timedelta(seconds=CODE_LIFE)).isoformat()}}
    email, name = user.email, user.full_name or ""
    await db.commit()
    if not await email_service.send_esign_code(email, code, name, document=("home inventory", "état des lieux")):
        raise HTTPException(status_code=503, detail="sign_code_not_sent")
    return {"sent": True}


@router.post("/{inventory_id}/sign")
async def sign(inventory_id: UUID, body: SignRequest, request: Request, user: User = Depends(get_current_user),
               db: AsyncSession = Depends(get_db)):
    report, party = await _signer(db, inventory_id, user, body.document_hash)
    if not body.consent:
        raise HTTPException(status_code=400, detail="sign_consent_needed")
    await _signed_file(report)  # still the file that was read

    pending = (report.step_up or {}).get(party)
    others = {name: value for name, value in (report.step_up or {}).items() if name != party}
    if not pending or pending["attempts"] >= MAX_ATTEMPTS or utcnow() > datetime.fromisoformat(pending["expires_at"]):
        report.step_up = others
        await db.commit()
        raise HTTPException(status_code=400, detail="sign_code_expired")
    if not hmac.compare_digest(pending["digest"], digest_of(report, user.id, body.code)):
        report.step_up = {**others, party: {**pending, "attempts": pending["attempts"] + 1}}
        await db.commit()  # counted before refusing
        raise HTTPException(status_code=400, detail="sign_code_wrong")
    report.step_up = others

    entry = esign.build_audit_entry(
        party, user, ip=client_ip(request), user_agent=request.headers.get("user-agent"),
        consent="Je consens à signer électroniquement cet état des lieux (eIDAS).", step_up="email_code")
    setattr(report, f"signature_{party}", entry)
    done = bool(report.signature_landlord and report.signature_tenant)
    if done:
        report.status, report.completed_at = InventoryStatus.COMPLETED, naive_utcnow()
        report.manifest = esign.sign_manifest({
            "manifest_id": "inv_" + os.urandom(16).hex(), "inventory_id": str(report.id),
            "lease_id": str(report.lease_id), "type": report.type.value, "document_hash": report.document_hash,
            "finalised_at": utcnow().replace(microsecond=0).isoformat(),
            "signatures": [report.signature_landlord, report.signature_tenant], "disclaimer": DISCLAIMER})
    else:
        report.status = (InventoryStatus.PENDING_TENANT_SIGNATURE if party == "landlord"
                         else InventoryStatus.PENDING_LANDLORD_SIGNATURE)
    recipient = _other(report, party)
    await db.commit()
    await tell_about_inventory(db, "inventory_signed" if done else "inventory_ready", recipient, inventory_id)
    return await shown_again(db, inventory_id, user)


@router.post("/{inventory_id}/additions", status_code=201)
async def ask_addition(inventory_id: UUID, body: AdditionRequest, user: User = Depends(get_current_user),
                       db: AsyncSession = Depends(get_db)):
    """The tenant's right to complete the move-in report: ten days, longer for the heating
    (the first month it is on, which only the parties can date)."""
    report, party = await load(db, inventory_id, user, lock=True)
    if party != "tenant":
        raise HTTPException(status_code=403, detail="Not authorized")
    if report.type != InventoryType.MOVE_IN or report.status != InventoryStatus.COMPLETED:
        raise HTTPException(status_code=409, detail="inventory_not_ready")
    if not body.heating and naive_utcnow().date() > report.completed_at.date() + timedelta(days=ADDITION_DAYS):
        raise HTTPException(status_code=409, detail="addition_too_late")
    asked = report.additions or []
    if len(asked) >= MAX_ADDITIONS:
        raise HTTPException(status_code=409, detail="too_many_additions")
    report.additions = [*asked, {
        "id": uuid4().hex, "text": body.text, "heating": body.heating, "asked_at": utcnow().isoformat(),
        "accepted": None, "reason": "", "answered_at": None}]
    recipient = _other(report, party)
    await db.commit()
    await tell_about_inventory(db, "inventory_addition", recipient, inventory_id)
    return await shown_again(db, inventory_id, user)


@router.post("/{inventory_id}/additions/{addition_id}/answer")
async def answer_addition(inventory_id: UUID, addition_id: str, body: AdditionAnswer,
                          user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    report, party = await load(db, inventory_id, user, lock=True)
    if party != "landlord":
        raise HTTPException(status_code=403, detail="Not authorized")
    waiting = next((a for a in report.additions or [] if a["id"] == addition_id and a["accepted"] is None), None)
    if waiting is None:
        raise HTTPException(status_code=409, detail="addition_answered")
    answered = {**waiting, "accepted": body.accepted, "reason": body.reason, "answered_at": utcnow().isoformat()}
    report.additions = [answered if a["id"] == addition_id else a for a in report.additions]
    recipient = _other(report, party)
    await db.commit()
    await tell_about_inventory(db, "inventory_answer", recipient, inventory_id)
    return await shown_again(db, inventory_id, user)
