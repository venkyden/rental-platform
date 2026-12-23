"""
API endpoints for Document Management and Verification.
"""

import logging
import os
import secrets
from datetime import datetime
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.document import Document, DocumentType, VerificationStatus
from app.models.user import User
from app.routers.auth import get_current_user

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/documents", tags=["Documents"])

UPLOAD_DIR = os.environ.get("UPLOAD_DIR_DOCS", "uploads/documents")
try:
    os.makedirs(UPLOAD_DIR, exist_ok=True)
except PermissionError:
    pass


@router.post("/upload", status_code=status.HTTP_201_CREATED)
async def upload_document(current_user: User = Depends(get_current_user)):  # noqa: ARG001 — auth stays required
    """Refused: Roomivo does not keep source documents (CLAUDE.md boundary).

    This used to store IDs, payslips and tax notices in object storage for good.
    Identity, income, guarantor and property documents go through the checks,
    which verify and discard them; anything else stays with the user.
    """
    raise HTTPException(
        status_code=status.HTTP_410_GONE,
        detail=(
            "Roomivo ne conserve pas vos justificatifs. Faites vérifier votre identité, "
            "vos revenus ou votre garant ; gardez les autres pièces et transmettez-les "
            "directement au propriétaire."
        ),
    )


def _document_storage_key(doc: Document) -> Optional[str]:
    """Storage key of a legacy stored document, recovered from its URL.

    Rows never kept the key (the column the upload wrote to did not exist), but
    every object lived under documents/{user_id}/, which the URL still carries.
    """
    url = (doc.file_url or "").split("?", 1)[0]
    return "documents/" + url.split("documents/", 1)[1] if "documents/" in url else None


@router.get("", response_model=List[dict])  # Simple dict response for now
async def list_documents(
    current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)
):
    """List my documents"""
    result = await db.execute(
        select(Document)
        .where(Document.user_id == current_user.id)
        .order_by(Document.created_at.desc())
    )
    docs = result.scalars().all()

    return [
        {
            "id": str(d.id),
            "file_name": d.file_name,
            "document_type": d.document_type,
            "verification_status": d.verification_status,
            "created_at": d.created_at,
        }
        for d in docs
    ]


# Specialized Verification Endpoints


@router.post("/verify/income", status_code=status.HTTP_201_CREATED)
async def submit_income_proof(current_user: User = Depends(get_current_user)):
    """Refused, like /upload: income is checked through /verification, not stored."""
    return await upload_document(current_user=current_user)


@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_document(
    document_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Delete a document"""
    import uuid

    try:
        doc_uuid = uuid.UUID(document_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid UUID")

    result = await db.execute(select(Document).where(Document.id == doc_uuid))
    doc = result.scalar_one_or_none()

    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    if doc.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not your document")

    # Purge the stored file before dropping its last DB reference (GDPR erasure
    # must remove both the record and the object)
    from app.services.storage import storage

    storage_key = _document_storage_key(doc)
    if storage_key:
        await storage.purge_object(storage_key, "delete_document")

    await db.delete(doc)
    await db.commit()
    return
