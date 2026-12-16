"""Erasure (GDPR Art. 17) reaches every table that holds the person's data.

Before, /gdpr/delete anonymised the users row and some files but left behind:
credentials still publicly verifiable under the person's name, dossier share
links, the messages they wrote, their applications (cover letter and profile
snapshot), onboarding answers, notifications, feedback, verification records,
team invites to their address, saved listings and webhook subscriptions.

Kept on purpose (Art. 17(3)(b) and (e)): leases and disputes, and biometric
consent records, which prove consent was given.
"""

import uuid
from datetime import timedelta

import pytest
from sqlalchemy import select, text

from app.core.timeutils import naive_utcnow
from app.models.application import Application
from app.models.credential import Credential
from app.models.document import Document
from app.models.dossier import DossierShareLink, TrustDossier
from app.models.feedback import Feedback
from app.models.messages import Conversation, Message
from app.models.notification import Notification, NotificationType
from app.models.property import SavedProperty
from app.models.team import TeamMember
from app.models.user import OnboardingResponse, VerificationRecord
from app.models.webhook_subscriptions import WebhookSubscription
from tests_integration.conftest import auth, make_application, make_property, make_user


async def _seed(sm, tenant, landlord, prop):
    now = naive_utcnow()
    async with sm() as s:
        cred = Credential(
            id=f"cred-{uuid.uuid4().hex}", subject_role="tenant", rail="FR",
            subject_user_id=tenant.id, subject_display_name="Jean Dupont",
            issued_at=now, expires_at=now + timedelta(days=30), claims={"identity": "MEDIUM"},
            disclaimer="d", signature="s" * 64,
        )
        dossier = TrustDossier(user_id=tenant.id, role="tenant", status="ready")
        s.add_all([cred, dossier])
        await s.flush()
        link = DossierShareLink(dossier_id=dossier.id, token=uuid.uuid4().hex,
                                expires_at=now + timedelta(days=7))
        conv = Conversation(property_id=prop.id, landlord_id=landlord.id, tenant_id=tenant.id)
        s.add_all([link, conv])
        await s.flush()
        mine = Message(conversation_id=conv.id, sender_id=tenant.id,
                       content="Mon numéro : 06 12 34 56 78", extra_data={"attachment": "x"})
        theirs = Message(conversation_id=conv.id, sender_id=landlord.id, content="Merci, à bientôt")
        s.add_all([
            mine, theirs,
            OnboardingResponse(user_id=tenant.id, responses={"budget": 700}),
            Notification(user_id=tenant.id, type=NotificationType.SYSTEM, title="t", message="m"),
            Feedback(user_id=tenant.id, category="ux", message="J'habite rue X"),
            TeamMember(landlord_id=landlord.id, email=tenant.email, name="Jean"),
            Document(user_id=tenant.id, file_url="https://cdn.example/documents/x.pdf",
                     file_name="avis.pdf", document_type="tax_notice"),
            SavedProperty(user_id=tenant.id, property_id=prop.id),
            WebhookSubscription(landlord_id=tenant.id, name="hook", url="https://example.com/h", events=[]),
        ])
        # Nothing in the app writes this table today, and its enum column takes
        # the lowercase value the ORM mapping doesn't send: seed it directly.
        await s.execute(
            text("INSERT INTO verification_records (id, user_id, verification_type, status, verification_data, created_at) "
                 "VALUES (:id, :uid, 'document', 'verified', '{\"name\": \"Jean\"}', now())"),
            {"id": uuid.uuid4(), "uid": tenant.id},
        )
        await s.commit()
        return cred.id, link.id, mine.id, theirs.id


@pytest.mark.asyncio
async def test_erasure_reaches_every_table(client, sessionmaker_):
    tenant = await make_user(sessionmaker_, role="tenant")
    landlord = await make_user(sessionmaker_, role="landlord")
    prop = await make_property(sessionmaker_, landlord, status="active")
    application = await make_application(sessionmaker_, tenant, prop)
    cred_id, link_id, mine_id, theirs_id = await _seed(sessionmaker_, tenant, landlord, prop)

    r = await client.delete("/gdpr/delete", headers=auth(tenant))
    assert r.status_code == 200, r.text

    async with sessionmaker_() as s:
        cred = await s.get(Credential, cred_id)
        assert cred.revoked and cred.revoked_at is not None
        assert cred.subject_display_name is None

        assert await s.get(DossierShareLink, link_id) is None
        assert (await s.execute(select(TrustDossier).where(TrustDossier.user_id == tenant.id))).first() is None

        mine, theirs = await s.get(Message, mine_id), await s.get(Message, theirs_id)
        assert "06 12" not in mine.content and not mine.extra_data
        assert theirs.content == "Merci, à bientôt"  # the other party's words stay

        assert await s.get(Application, application.id) is None
        for model, column in (
            (OnboardingResponse, OnboardingResponse.user_id),
            (Notification, Notification.user_id),
            (Feedback, Feedback.user_id),
            (VerificationRecord, VerificationRecord.user_id),
            (Document, Document.user_id),
            (SavedProperty, SavedProperty.user_id),
            (WebhookSubscription, WebhookSubscription.landlord_id),
        ):
            rows = (await s.execute(select(model).where(column == tenant.id))).all()
            assert rows == [], model.__tablename__
        invites = (await s.execute(select(TeamMember).where(TeamMember.email == tenant.email))).all()
        assert invites == []
