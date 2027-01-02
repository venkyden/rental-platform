"""The files of a lease, for its two parties: the lease, its signed copy, and what was joined to it."""

import asyncio
import logging
from uuid import UUID

from fastapi import APIRouter, Depends, File, HTTPException, Request, Response, UploadFile
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.rate_limit import limiter
from app.core.timeutils import utcnow
from app.models.property import Property
from app.models.user import User
from app.models.visits_and_leases import Lease
from app.routers.auth import get_current_user
from app.routers.official_leases import _checked_landlord as checked_landlord, _read_annexes as read_annexes, _store as store
from app.services import esign
from app.services.lease_signatures import signed_copy
from app.services.notification_service import tell_quietly
from app.services.storage import StorageUnavailableError, storage

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/leases", tags=["leases"])


async def _own_lease(lease_id: UUID, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)) -> Lease:
    """Header auth only: a token in the address would leak into histories, logs and Referer headers."""
    lease = await db.get(Lease, lease_id)
    if not lease:
        raise HTTPException(status_code=404, detail="Lease not found")
    home = await db.get(Property, lease.property_id)
    if user.id != lease.tenant_id and user.id != home.landlord_id:
        raise HTTPException(status_code=403, detail="Not authorized")
    return lease


async def _stored(lease: Lease, key: str, expected: str | None) -> bytes:
    """The file as it was when the lease was written, or an error if it is gone or no longer the same."""
    try:
        content = await storage.download_file(key)
    except StorageUnavailableError:
        logger.exception("Storage unavailable for lease %s", lease.id)
        raise HTTPException(status_code=503, detail="Le bail est momentanément indisponible. Réessayez dans un instant.")
    if content is None or (expected and esign.compute_document_hash(content) != expected):
        logger.error("Stored lease file missing or altered, lease %s", lease.id)
        raise HTTPException(status_code=409, detail="Le fichier du bail est introuvable ou a été modifié.")
    return content


def _pdf(content: bytes, name: str) -> Response:
    return Response(content, media_type="application/pdf",
                    headers={"Content-Disposition": f"attachment; filename={name}.pdf"})


@router.get("/{lease_id}/download")
async def download_lease_pdf(original: bool = False, lease: Lease = Depends(_own_lease)):
    """The file to sign, then the copy with both signatures. `original`: the file as signed, to check its fingerprint."""
    if not lease.pdf_path or not lease.document_hash:
        raise HTTPException(status_code=409, detail="Ce bail n'a pas encore de document.")
    content = await _stored(lease, lease.pdf_path, lease.document_hash)
    if lease.esign_manifest and not original:
        if not esign.verify_manifest(lease.esign_manifest, current_document_hash=lease.document_hash):
            logger.error("Signing record does not match, lease %s", lease.id)
            raise HTTPException(status_code=409, detail="Le fichier du bail est introuvable ou a été modifié.")
        content = await asyncio.to_thread(signed_copy, content, lease.esign_manifest, {
            "landlord": lease.landlord_signature, "tenant": lease.tenant_signature})
    return _pdf(content, f"Bail_{lease.start_date:%Y%m%d}")


@router.get("/{lease_id}/files/{kind}")
async def download_joined_file(kind: str, lease: Lease = Depends(_own_lease)):
    """The information notice or a diagnostic, exactly as the lease names it."""
    terms = lease.terms or {}
    key = (terms.get("annexes") or {}).get(kind)
    if not key:
        raise HTTPException(status_code=404, detail="Ce fichier n'est pas joint au bail.")
    return _pdf(await _stored(lease, key, (terms.get("hashes") or {}).get(kind)), kind)


@router.post("/{lease_id}/files/{kind}", status_code=201)
@limiter.limit("20/hour")
async def add_report(
    lease_id: UUID, kind: str, request: Request,  # noqa: ARG001 (consumed by @limiter)
    file: UploadFile = File(...), landlord: User = Depends(checked_landlord), db: AsyncSession = Depends(get_db),
):
    """A diagnostic that arrives after the lease was written, signed or not. The lease itself does not change."""
    lease = await db.scalar(select(Lease).where(Lease.id == lease_id).with_for_update())
    if not lease or lease.landlord_id != landlord.id:
        raise HTTPException(status_code=404, detail="Dossier introuvable.")
    if lease.status == "cancelled" or kind not in (lease.terms or {}).get("missing", []):
        raise HTTPException(status_code=409, detail="Ce document est déjà joint, ou ce bail ne l'attend pas.")
    content = (await read_annexes([kind], [file]))[kind]
    key, tenant_id = await store(content, kind, lease.id), lease.tenant_id
    terms = lease.terms
    lease.terms = {**terms, "annexes": {**terms["annexes"], kind: key},
                   "hashes": {**terms["hashes"], kind: esign.compute_document_hash(content)},
                   "missing": [other for other in terms["missing"] if other != kind],
                   "added_later": {**terms.get("added_later", {}), kind: utcnow().isoformat()}}
    await db.commit()
    await tell_quietly(db, "notify_lease_report_added", tenant_id, lease_id)
    return {"kind": kind}
