"""
GDPR Data Export & Right to Erasure (Right to be Forgotten)

Endpoints:
  GET  /api/v1/gdpr/export   — Download all personal data (Art. 20 portability)
  DELETE /api/v1/gdpr/delete  — Anonymise & deactivate account (Art. 17 erasure)
"""

import logging
from datetime import datetime, timezone

from app.core.timeutils import naive_utcnow

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import delete, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.user import User
from app.routers.auth import get_current_user
from app.services import listing_closure
from app.services.notification_service import tell_about_visit

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/gdpr", tags=["GDPR"])


def _enum(value):
    """Render an enum/scalar column as a plain JSON-safe value."""
    if value is None:
        return None
    return value.value if hasattr(value, "value") else str(value)

# Safety ceiling for the per-user export collections. A single user's data is
# naturally bounded, so this is a guard against pathological memory use rather
# than user-facing pagination — it is set high enough never to truncate a
# legitimate Art. 20 export.
_EXPORT_ROW_CAP = 10000


@router.get("/export")
async def export_user_data(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    GDPR Art. 20 — Right to Data Portability.

    Returns all personal data associated with the authenticated user
    in a structured, machine-readable JSON format.
    """
    # Fetch fresh user record
    result = await db.execute(select(User).where(User.id == current_user.id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    # ── Collect related personal data (GDPR Art. 20) ─────────────────────
    # Each collection is guarded independently and logs on failure. The
    # previous implementation queried a non-existent column inside a bare
    # `except: pass`, so every export silently returned zero properties and
    # zero messages — a real portability defect.
    from app.models.property import Property
    from app.models.messages import Message
    from app.models.application import Application
    from app.models.document import Document
    from app.models.visits_and_leases import Lease
    from app.models.dispute import Dispute
    from app.models.biometric_consent import BiometricConsent
    from app.models.visits_and_leases import VisitSlot

    async def _collect(label: str, stmt, mapper):
        try:
            rows = (await db.execute(stmt.limit(_EXPORT_ROW_CAP))).scalars().all()
            return [mapper(r) for r in rows]
        except Exception as exc:  # defensive per-table guard, never silent
            logger.warning(
                "GDPR export: failed to collect %s for user %s: %s", label, user.id, exc
            )
            return []

    properties_data = await _collect(
        "properties",
        select(Property).where(Property.landlord_id == user.id),
        lambda p: {
            "id": str(p.id),
            "title": getattr(p, "title", None),
            "address": getattr(p, "address_line1", None),
            "city": getattr(p, "city", None),
            "monthly_rent": float(getattr(p, "monthly_rent", 0) or 0),
            "created_at": str(getattr(p, "created_at", "")),
        },
    )

    messages_data = await _collect(
        "messages",
        select(Message).where(Message.sender_id == user.id),
        lambda m: {
            "id": str(m.id),
            "conversation_id": str(getattr(m, "conversation_id", "")),
            "content": getattr(m, "content", ""),
            "sent_at": str(getattr(m, "created_at", "")),
        },
    )

    applications_data = await _collect(
        "applications",
        select(Application).where(Application.tenant_id == user.id),
        lambda a: {
            "id": str(a.id),
            "property_id": str(getattr(a, "property_id", "")),
            "status": _enum(getattr(a, "status", None)),
            "cover_letter": getattr(a, "cover_letter", None),
            "created_at": str(getattr(a, "created_at", "")),
        },
    )

    documents_data = await _collect(
        "documents",
        select(Document).where(Document.user_id == user.id),
        lambda d: {
            "id": str(d.id),
            "file_name": getattr(d, "file_name", None),
            "document_type": _enum(getattr(d, "document_type", None)),
            "created_at": str(getattr(d, "created_at", "")),
        },
    )

    leases_data = await _collect(
        "leases",
        select(Lease).where((Lease.tenant_id == user.id) | (Lease.landlord_id == user.id)),
        lambda l: {
            "id": str(l.id),
            "role": "tenant" if getattr(l, "tenant_id", None) == user.id else "landlord",
            "rent_amount": float(getattr(l, "rent_amount", 0) or 0),
            "status": _enum(getattr(l, "status", None)),
            "created_at": str(getattr(l, "created_at", "")),
        },
    )

    disputes_data = await _collect(
        "disputes",
        select(Dispute).where((Dispute.raised_by_id == user.id) | (Dispute.accused_id == user.id)),
        lambda d: {
            "id": str(d.id),
            "title": getattr(d, "title", None),
            "category": _enum(getattr(d, "category", None)),
            "status": _enum(getattr(d, "status", None)),
            "created_at": str(getattr(d, "created_at", "")),
        },
    )

    biometric_consents_data = await _collect(
        "biometric_consents",
        select(BiometricConsent).where(BiometricConsent.user_id == user.id),
        lambda c: {
            "consent_version": c.consent_version,
            "consented_at": str(c.consented_at),
            "user_agent": c.user_agent,
        },
    )

    # Visits the user booked (tenant) or hosts (landlord) — their personal data.
    visits_data = await _collect(
        "visits",
        select(VisitSlot).where((VisitSlot.tenant_id == user.id) | (VisitSlot.landlord_id == user.id)),
        lambda v: {
            "id": str(v.id),
            "property_id": str(getattr(v, "property_id", "")),
            "role": "visitor" if getattr(v, "tenant_id", None) == user.id else "host",
            "start_time": str(getattr(v, "start_time", "")),
            "is_booked": getattr(v, "is_booked", None),
            "is_video": getattr(v, "is_video", None),
            "confirmed_at": str(getattr(v, "confirmed_at", "")),
            "room_label": getattr(v, "room_label", None),
        },
    )

    # Build export payload
    export = {
        "export_date": datetime.now(timezone.utc).isoformat(),
        "format_version": "1.0",
        "user": {
            "id": str(user.id),
            "email": user.email,
            "full_name": user.full_name,
            "first_name": getattr(user, "first_name", None),
            "bio": getattr(user, "bio", None),
            "phone": getattr(user, "phone", None),
            "role": user.role.value if hasattr(user.role, "value") else str(user.role),
            "verification": {
                "email_verified": user.email_verified,
                "identity_verified": user.identity_verified,
                "employment_verified": user.employment_verified,
                "income_status": getattr(user, "income_status", None),
                "guarantor_status": getattr(user, "guarantor_status", None),
                "guarantor_type": getattr(user, "guarantor_type", None),
                "visale_id": getattr(user, "visale_id", None),
                "garantme_ref": getattr(user, "garantme_ref", None),
                # Deposit-binding (items 15/16): already stored masked (masked IBAN +
                # name-match verdict only, never the raw IBAN/holder name), so it is
                # safe to surface verbatim in the Art. 20 portability export.
                "deposit_binding": (user.deposit_binding_data or {}).get("binding")
                if isinstance(user.deposit_binding_data, dict) else None,
                "landlord_entity": (user.deposit_binding_data or {}).get("landlord_entity")
                if isinstance(user.deposit_binding_data, dict) else None,
            },
            "trust_score": user.trust_score,
            "risk_tier": user.risk_tier,
            "segment": user.segment,
            "preferences": user.preferences,
            "contact_preferences": user.contact_preferences,
            "onboarding_completed": user.onboarding_completed,
            "created_at": str(user.created_at),
            "updated_at": str(user.updated_at),
            "last_login": str(user.last_login) if user.last_login else None,
        },
        "properties": properties_data,
        "messages_sent": messages_data,
        "applications": applications_data,
        "documents": documents_data,
        "leases": leases_data,
        "disputes": disputes_data,
        "biometric_consents": biometric_consents_data,
        "visits": visits_data,
    }

    return export


@router.delete("/delete", status_code=status.HTTP_200_OK)
async def delete_user_data(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    GDPR Art. 17 — Right to Erasure (Right to be Forgotten).

    Anonymises the user's personal data and deactivates the account.
    We retain the anonymised record for legal obligations (invoicing,
    fraud prevention) as permitted by GDPR Art. 17(3)(b) and (e).
    """
    # 1. Physical File Deletion (GDPR Art. 17 — True Erasure)
    from app.services.storage import storage
    from app.models.property import Property
    from app.models.document import Document
    from app.models.visits_and_leases import Lease
    from app.services.listing_privacy import ERASED, ERASED_USER

    # Delete verification documents (using new folder structure)
    await storage.delete_files_by_prefix(f"verification/identity/{current_user.id}")
    await storage.delete_files_by_prefix(f"verification/intl/identity/{current_user.id}")
    await storage.delete_files_by_prefix(f"verification/employment/{current_user.id}")
    await storage.delete_files_by_prefix(f"verification/guarantor/{current_user.id}")
    await storage.delete_files_by_prefix(f"verification/property/{current_user.id}")
    # Compiled trust-dossier PDFs (folder is dossiers/{user_id}). The dossier
    # feature is parked on the archive/credential-layer branch, but PDFs
    # compiled before that may still exist, so keep clearing the folder.
    await storage.delete_files_by_prefix(f"dossiers/{current_user.id}")

    # Avatar lives under shared avatars/ folder (randomized name, no per-user
    # prefix) — delete by stored key
    if current_user.avatar_storage_key:
        await storage.purge_object(current_user.avatar_storage_key, "gdpr_erasure_avatar")

    # Fallback: Delete specific keys if they exist in JSONB (for older uploads)
    if current_user.identity_data and isinstance(current_user.identity_data, dict):
        key = current_user.identity_data.get("storage_key")
        if key: await storage.delete_file(key)
        
    if current_user.employment_data and isinstance(current_user.employment_data, dict):
        key = current_user.employment_data.get("storage_key")
        if key: await storage.delete_file(key)

    # Delete property media and mark properties as inactive
    props_result = await db.execute(select(Property).where(Property.landlord_id == current_user.id))
    properties = props_result.scalars().all()
    closed, visits = [], []  # who to tell once the erasure is committed
    for prop in properties:
        await listing_closure.lock_listing(db, prop.id)
        closed.append((await listing_closure.close_applications(db, prop.id), str(prop.title)))
        visits += await listing_closure.cancel_visits(db, prop)
        await listing_closure.erase_media_rows(db, prop)
        await storage.delete_files_by_prefix(f"properties/{prop.id}")
        # Also check property-level ownership docs
        if prop.ownership_data and isinstance(prop.ownership_data, dict):
            key = prop.ownership_data.get("storage_key")
            if key: await storage.delete_file(key)
        prop.status = "inactive"
        prop.ownership_verified, prop.ownership_data = False, None  # names the owner
        # A home that was let keeps its address: the lease refers to it.
        if await db.scalar(select(Lease.id).where(Lease.property_id == prop.id).limit(1)) is None:
            prop.address_line1 = prop.title = ERASED
            prop.address_line2 = prop.latitude = prop.longitude = None
            # These can name the street or place it on a map.
            prop.description = prop.public_transport = prop.nearby_landmarks = None
            prop.room_details = prop.custom_amenities = prop.charges_description = None
            prop.complement_de_loyer_justification = prop.flatmates = prop.walkthrough_answers = None

    # Source documents from the retired /documents vault. Every object lived
    # under documents/{user_id}/, including uploads whose row was never written
    # (the upload crashed after storing the file), so clear the folder, then rows.
    await storage.delete_files_by_prefix(f"documents/{current_user.id}")
    await db.execute(delete(Document).where(Document.user_id == current_user.id))

    # 1b. The person's data in other tables. Kept on purpose (Art. 17(3)(b)/(e)):
    # leases and disputes (legal claims), and biometric consent records (proof
    # that consent was given).
    from app.models.application import Application
    from app.models.credential import Credential
    from app.models.dossier import TrustDossier
    from app.models.feedback import Feedback
    from app.models.messages import Message
    from app.models.notification import Notification
    from app.models.property import SavedProperty
    from app.models.user import OnboardingResponse, VerificationRecord
    from app.models.webhook_subscriptions import WebhookSubscription

    # Credentials stay verifiable as revoked, but no longer carry the name.
    await db.execute(
        update(Credential)
        .where(Credential.subject_user_id == current_user.id)
        .values(
            revoked=True,
            revoked_at=func.coalesce(Credential.revoked_at, naive_utcnow()),
            subject_display_name=None,
        )
    )
    # Share links go with their dossier (ON DELETE CASCADE).
    await db.execute(delete(TrustDossier).where(TrustDossier.user_id == current_user.id))
    # The other party keeps the conversation; the erased person's words go.
    await db.execute(
        update(Message)
        .where(Message.sender_id == current_user.id)
        .values(content="[Message supprimé : compte effacé]", extra_data={})
    )
    await db.execute(delete(Application).where(Application.tenant_id == current_user.id))
    given_back = await listing_closure.give_back_visits(db, current_user.id)
    for model, column in (
        (OnboardingResponse, OnboardingResponse.user_id),
        (Notification, Notification.user_id),
        (Feedback, Feedback.user_id),
        (VerificationRecord, VerificationRecord.user_id),
        (SavedProperty, SavedProperty.user_id),
        (WebhookSubscription, WebhookSubscription.landlord_id),
    ):
        await db.execute(delete(model).where(column == current_user.id))

    # 2. Database Anonymisation
    # Reports this person filed keep their content, not who sent them.
    from app.models.content_report import ContentReport
    await db.execute(
        update(ContentReport)
        .where(func.lower(ContentReport.notifier_email) == current_user.email.lower())
        .values(notifier_name=None, notifier_email=None)
    )

    anonymised_email = f"deleted_{current_user.id}@anonymised.roomivo.internal"

    await db.execute(
        update(User)
        .where(User.id == current_user.id)
        .values(
            email=anonymised_email,
            google_id=None,
            hashed_password=None,
            full_name=ERASED_USER,
            first_name=None,
            phone=None,
            bio=None,
            profile_picture_url=None,
            identity_data=None,
            identity_status="deleted",
            employment_data=None,
            employment_status="deleted",
            ownership_data=None,
            ownership_status="deleted",
            # income/guarantor were omitted from erasure — they hold the
            # user's verification PII, and guarantor_data holds THIRD-PARTY (the
            # guarantor's) name/metadata. Encryption at rest is not erasure.
            income_data=None,
            income_status="deleted",
            guarantor_type=None,
            guarantor_data=None,
            guarantor_status="deleted",
            visale_id=None,
            garantme_ref=None,
            deposit_binding_data=None,
            preferences=None,
            contact_preferences=None,
            segment=None,
            is_active=False,
            updated_at=naive_utcnow(),
        )
    )
    await db.commit()
    for applicants, title in closed:
        await listing_closure.tell_applicants(db, applicants, title)
    await listing_closure.tell_visitors(db, visits)
    for visit, landlord_id in given_back:
        await tell_about_visit(db, visit, "visit_cancelled", landlord_id, "/visits")

    return {
        "status": "deleted",
        "message": "Your personal data has been anonymised and your account deactivated. "
        "A minimal anonymised record is retained for legal compliance (invoicing, fraud prevention). "
        "If you believe any data remains, contact contact@roomivo.eu.",
        "deleted_at": datetime.now(timezone.utc).isoformat(),
        "data_retention_note": "Anonymised records retained per GDPR Art. 17(3)(b)(e) for legal obligations.",
    }


@router.post("/purge-stale-applications", status_code=status.HTTP_202_ACCEPTED)
async def trigger_stale_applications_purge(
    current_user: User = Depends(get_current_user),
):
    """
    Triggers the Celery task to purge REJECTED/WITHDRAWN applications older than 30 days.
    Only accessible by admins.
    """
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only administrators can trigger data retention purges."
        )

    from app.workers.tasks import purge_stale_applications_task
    # Dispatch to Celery
    task = purge_stale_applications_task.delay()
    
    return {
        "status": "accepted",
        "message": "Stale applications purge task dispatched to background workers.",
        "task_id": task.id
    }
