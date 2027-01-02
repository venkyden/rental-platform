"""
The copy of their data a person can download (GDPR Art. 15 and 20).

What they gave or did on Roomivo, and what we concluded about them. Other people's
words and details stay out (Art. 15(4)): messages received, the other party to a
lease. A part that can't be read fails the whole export: a file with silent gaps
would look complete.
"""

from fastapi.encoders import jsonable_encoder
from sqlalchemy import func, inspect, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.timeutils import utcnow
from app.models.agency import Agency
from app.models.application import Application
from app.models.biometric_consent import BiometricConsent
from app.models.content_report import ContentReport
from app.models.credential import Credential
from app.models.dispute import Dispute
from app.models.document import Document
from app.models.feedback import Feedback
from app.models.inventory import Inventory
from app.models.messages import Message
from app.models.notification import Notification
from app.models.property import Property, SavedProperty
from app.models.user import OnboardingResponse, User, VerificationRecord
from app.models.visits_and_leases import Lease, VisitSlot
from app.models.webhook_subscriptions import WebhookSubscription

_LEASE = ("id", "property_id", "lease_type", "status", "start_date", "end_date", "rent_amount", "charges_amount",
          "deposit_amount", "deposit_due", "created_at")
_VISIT = ("id", "property_id", "start_time", "end_time", "is_booked", "is_video", "confirmed_at", "room_label")
_DISPUTE = ("id", "category", "status", "title", "created_at", "closed_at")
# Where a file is kept says nothing about the person, and may open it.
_INTERNAL = ("storage_key", "redis_key", "file_url")
_CHECKS = ("identity", "employment", "income", "ownership", "deposit_binding")
# The guarantor is someone else: our conclusions only, never their income or papers.
_GUARANTOR = ("status", "assurance", "consent_at", "verified_at", "guaranteed_amount", "rent_limits", "validity_date")


def _without_internals(value):
    if isinstance(value, dict):
        return {k: _without_internals(v) for k, v in value.items() if k not in _INTERNAL}
    return [_without_internals(v) for v in value] if isinstance(value, list) else value


def _some(row, names: tuple[str, ...]) -> dict:
    return {name: getattr(row, name) for name in names}


def _all(row) -> dict:
    return _without_internals({c.key: getattr(row, c.key) for c in inspect(type(row)).column_attrs})


def _account(user: User) -> dict:
    return {
        **_some(user, ("id", "email", "full_name", "first_name", "bio", "phone", "role", "available_roles",
                       "profile_picture_url", "trust_score", "risk_tier", "segment", "preferences",
                       "contact_preferences", "marketing_consent", "marketing_consent_at", "terms_acceptances", "onboarding_status",
                       "onboarding_completed", "created_at", "updated_at", "last_login")),
        "signs_in_with_google": user.google_id is not None,
        "verification": {
            **_some(user, ("email_verified", "identity_verified", "identity_status", "employment_verified",
                           "employment_status", "income_verified", "income_status", "ownership_verified",
                           "ownership_status", "guarantor_type", "guarantor_status", "visale_id", "garantme_ref")),
            "results": {
                **{check: _without_internals(getattr(user, f"{check}_data")) for check in _CHECKS},
                "guarantor": {k: v for k, v in (user.guarantor_data or {}).items() if k in _GUARANTOR},
            },
        },
    }


def _first_payment(lease: Lease, mine) -> dict:
    """The account belongs to the landlord; the dates concern both."""
    hidden = {"step_up"} if lease.landlord_id == mine else {"step_up", "iban", "holder", "name_matches", "changed_at"}
    return {key: value for key, value in (lease.first_payment or {}).items() if key not in hidden}


def _inventory(report: Inventory, role: str) -> dict:
    """The findings are both parties'; each one's address and signature are their own."""
    details, theirs = report.details or {}, {"tenant": "tenant_new_address", "landlord": "landlord_address"}[role]
    return {
        **_some(report, ("id", "lease_id", "type", "status", "date", "general_notes", "additions")),
        **{name: details.get(name) for name in ("visit_date", "meters", "keys", "remarks", "entry_date", theirs)},
        "items": [_some(item, ("category", "name", "condition", "quantity", "notes")) for item in report.items],
        "signature": getattr(report, f"signature_{role}"),
    }


async def export_of(db: AsyncSession, user: User) -> dict:
    async def rows(model, *conditions):
        return (await db.scalars(select(model).where(*conditions))).all()

    mine = user.id
    data = {
        "export_date": utcnow(),
        "format_version": "2.0",
        "user": _account(user),
        "properties": [_all(p) for p in await rows(Property, Property.landlord_id == mine)],
        "agency": [_some(a, ("siren", "name", "run_by_user", "card_number", "card_issuer", "card_expires_on",
                             "guarantor", "status", "decision_reason", "submitted_at", "decided_at")) for a in await rows(Agency, Agency.user_id == mine)],
        "applications": [_all(a) for a in await rows(Application, Application.tenant_id == mine)],
        "messages_sent": [_some(m, ("id", "conversation_id", "content", "created_at"))
                          for m in await rows(Message, Message.sender_id == mine)],
        "visits": [{**_some(v, _VISIT), "role": "visitor" if v.tenant_id == mine else "host"}
                   for v in await rows(VisitSlot, or_(VisitSlot.tenant_id == mine, VisitSlot.landlord_id == mine))],
        "leases": [{**_some(x, _LEASE), "first_payment": _first_payment(x, mine), **({"role": "tenant", "signature": x.tenant_signature} if x.tenant_id == mine
                                           else {"role": "landlord", "signature": x.landlord_signature})}
                   for x in await rows(Lease, or_(Lease.tenant_id == mine, Lease.landlord_id == mine))],
        "inventories": [
            _inventory(i, "tenant" if tenant_id == mine else "landlord")
            for i, tenant_id in await db.execute(
                select(Inventory, Lease.tenant_id).join(Lease, Inventory.lease_id == Lease.id)
                .options(selectinload(Inventory.items))
                .where(or_(Lease.tenant_id == mine, Lease.landlord_id == mine)))],
        "disputes": [
            {**_some(d, _DISPUTE), **(
                {"role": "reporter", **_some(d, ("description", "evidence_urls", "amount_claimed"))}
                if d.raised_by_id == mine else
                {"role": "accused", **_some(d, ("response_description", "response_evidence_urls"))})}
            for d in await rows(Dispute, or_(Dispute.raised_by_id == mine, Dispute.accused_id == mine))],
        "documents": [_all(d) for d in await rows(Document, Document.user_id == mine)],
        "saved_homes": [_some(s, ("property_id", "created_at"))
                        for s in await rows(SavedProperty, SavedProperty.user_id == mine)],
        "notifications": [_some(n, ("title", "message", "read", "created_at"))
                          for n in await rows(Notification, Notification.user_id == mine)],
        "questionnaire": [_all(o) for o in await rows(OnboardingResponse, OnboardingResponse.user_id == mine)],
        "verification_records": [_all(v) for v in await rows(VerificationRecord, VerificationRecord.user_id == mine)],
        "credentials": [_some(c, ("id", "claims", "issued_at", "expires_at", "revoked_at"))
                        for c in await rows(Credential, Credential.subject_user_id == mine)],
        "biometric_consents": [_some(c, ("consent_version", "consented_at", "withdrawn_at", "user_agent"))
                               for c in await rows(BiometricConsent, BiometricConsent.user_id == mine)],
        "feedback": [_all(f) for f in await rows(Feedback, Feedback.user_id == mine)],
        "webhooks": [_some(w, ("name", "url", "events", "is_active", "created_at"))
                     for w in await rows(WebhookSubscription, WebhookSubscription.landlord_id == mine)],
        "listing_reports": [_some(r, ("id", "property_id", "reason", "explanation", "status", "created_at"))
                            for r in await rows(ContentReport,
                                                func.lower(ContentReport.notifier_email) == user.email.lower())
                            if user.email_verified],  # anyone can sign up with someone else's address
    }
    return jsonable_encoder(data)
