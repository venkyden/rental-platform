"""
GDPR Data Export & Right to Erasure (Right to be Forgotten)

Endpoints:
  GET  /api/v1/gdpr/export   — Download all personal data (Art. 20 portability)
  DELETE /api/v1/gdpr/delete  — Anonymise & deactivate account (Art. 17 erasure)
"""

import logging
from datetime import datetime, timezone

from app.core.timeutils import naive_utcnow

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import delete, func, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.rate_limit import limiter
from app.models.user import User
from app.routers.auth import get_current_user
from app.services import listing_closure
from app.services.data_export import export_of
from app.services.notification_service import tell_about_visit

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/gdpr", tags=["GDPR"])


@router.get("/export")
@limiter.limit("10/hour")
async def export_user_data(
    request: Request,  # noqa: ARG001 (required by the limiter)
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """GDPR Art. 15 and 20: the person's own data, as JSON."""
    return await export_of(db, current_user)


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
    from app.services.inventory_erasure import erase_person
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
        prop.ownership_verified, prop.ownership_data, prop.owner = False, None, None  # names the owner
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
    # leases, their inventories and disputes (legal claims), and biometric consent records (proof
    # that consent was given).
    from app.models.agency import Agency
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
    unsigned_inventories = await erase_person(db, current_user.id)
    for lease in (await db.execute(select(Lease).where(
            or_(Lease.landlord_id == current_user.id, Lease.tenant_id == current_user.id),
            Lease.first_payment.is_not(None)).with_for_update())).scalars():
        # The bank account goes; that a payment was made or received stays with the lease.
        lease.first_payment = {part: mark for part, mark in (lease.first_payment or {}).items() if part in ("deposit", "rent")}
    given_back = await listing_closure.give_back_visits(db, current_user.id)
    for model, column in (
        (Agency, Agency.user_id),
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
            terms_acceptances=None,
            segment=None,
            is_active=False,
            updated_at=naive_utcnow(),
        )
    )
    await db.commit()
    for key in unsigned_inventories:
        await storage.purge_object(key, "gdpr_erasure_inventory")
    for applicants, title in closed:
        await listing_closure.tell_applicants(db, applicants, title)
    await listing_closure.tell_visitors(db, visits)
    for visit, landlord_id in given_back:
        await tell_about_visit(db, visit, "visit_cancelled", landlord_id, "/visits")

    return {
        "status": "deleted",
        "message": "Your personal data has been anonymised and your account deactivated. "
        "A minimal anonymised record is retained for legal compliance (invoicing, fraud prevention). "
        "If you believe any data remains, contact contact@roomivo.eu",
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
