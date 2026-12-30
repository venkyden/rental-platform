"""
What a person can do with their data: download a copy, withdraw the consent to the face
check, and leave no name behind in other people's older notifications.
"""

import json
import uuid

import pytest
from sqlalchemy import select

from app.models.biometric_consent import BiometricConsent
from app.models.content_report import ContentReport
from app.models.feedback import Feedback
from app.models.messages import Conversation, Message
from app.models.notification import Notification, NotificationType
from app.models.property import SavedProperty
from app.models.user import OnboardingResponse, User
from app.models.visits_and_leases import Lease, VisitSlot
from app.core.timeutils import naive_utcnow
from tests_integration.conftest import auth, make_application, make_property, make_slot, make_user
from tests_integration.test_protected_criteria_migration import _alembic

CONSENT = "/verification/biometric-consent"
SELFIE = {"file": ("s.jpg", b"\xff\xd8\xff" + b"\x00" * 100, "image/jpeg")}


@pytest.mark.asyncio
async def test_the_copy_holds_everything_about_me_and_nobody_else(client, sessionmaker_):
    tenant, landlord = await make_user(sessionmaker_), await make_user(sessionmaker_, role="landlord")
    prop = await make_property(sessionmaker_, landlord)
    await make_application(sessionmaker_, tenant, prop)
    slot = await make_slot(sessionmaker_, prop, landlord)
    async with sessionmaker_() as s:
        booked = await s.get(VisitSlot, slot.id)
        booked.tenant_id, booked.is_booked = tenant.id, True
        me = await s.get(User, tenant.id)
        me.identity_data = {"status": "verified", "storage_key": "verification/secret.jpg", "checks": {"mrz_valid": True}}
        me.income_data = {"files": [{"label": "payslip", "storage_key": "k", "file_url": "u"}]}
        me.income_status, me.guarantor_status, me.visale_id = "verified", "verified", "VS-2026-1"
        me.guarantor_data = {"assurance": "MEDIUM", "papers": [{"name": "ANIL-SHARMA"}], "monthly_income": 987654,
                             "several_incomes": True, "files": [{"name": "ANIL-SHARMA.pdf"}]}
        me.marketing_consent = True
        conv = Conversation(property_id=prop.id, landlord_id=landlord.id, tenant_id=tenant.id)
        s.add(conv)
        await s.flush()
        s.add_all([
            Message(conversation_id=conv.id, sender_id=tenant.id, content="Bonjour, est-ce libre ?"),
            Message(conversation_id=conv.id, sender_id=landlord.id, content="Mon numéro : 06 00 00 00 00"),
            Notification(user_id=tenant.id, type=NotificationType.SYSTEM, title="Bienvenue", message="m"),
            OnboardingResponse(user_id=tenant.id, responses={"budget": 700}),
            Feedback(user_id=tenant.id, category="ux", message="Très clair"),
            SavedProperty(user_id=tenant.id, property_id=prop.id),
            Lease(property_id=prop.id, landlord_id=landlord.id, tenant_id=tenant.id, start_date=naive_utcnow().date(),
                  rent_amount=500, deposit_amount=500, charges_amount=0, lease_type="meuble",
                  landlord_signature="LANDLORD-SIGNATURE", tenant_signature="MY-SIGNATURE"),
        ])
        await s.commit()

    r = await client.get("/gdpr/export", headers=auth(tenant))
    assert r.status_code == 200, r.text
    copy = r.json()
    for part in ("applications", "messages_sent", "visits", "leases", "notifications", "questionnaire", "feedback",
                 "saved_homes", "biometric_consents"):
        assert len(copy[part]) == 1, part
    assert copy["user"]["marketing_consent"] is True
    checks = copy["user"]["verification"]
    assert (checks["income_status"], checks["guarantor_status"], checks["visale_id"]) == (
        "verified", "verified", "VS-2026-1")
    results = checks["results"]
    assert results["identity"] == {"status": "verified", "checks": {"mrz_valid": True}}
    assert results["guarantor"] == {"assurance": "MEDIUM"}
    assert results["income"] == {"files": [{"label": "payslip"}]}
    assert copy["leases"][0]["signature"] == "MY-SIGNATURE"
    for not_mine in ("06 00 00 00 00", "LANDLORD-SIGNATURE", "ANIL-SHARMA", "987654", landlord.email, "hashed_password", "storage_key"):
        assert not_mine not in r.text

    theirs = (await client.get("/gdpr/export", headers=auth(landlord))).json()
    assert [p["id"] for p in theirs["properties"]] == [str(prop.id)]
    assert theirs["applications"] == [] and tenant.email not in json.dumps(theirs)


@pytest.mark.asyncio
@pytest.mark.parametrize("confirmed", [True, False])
async def test_reports_come_only_with_a_confirmed_address(client, sessionmaker_, confirmed):
    user, landlord = await make_user(sessionmaker_), await make_user(sessionmaker_, role="landlord")
    prop = await make_property(sessionmaker_, landlord)
    async with sessionmaker_() as s:
        (await s.get(User, user.id)).email_verified = confirmed
        s.add(ContentReport(property_id=prop.id, reason="scam", explanation="Demande un virement",
                            notifier_email=user.email.upper(), good_faith=True))
        await s.commit()
    copy = (await client.get("/gdpr/export", headers=auth(user))).json()
    assert len(copy["listing_reports"]) == int(confirmed)


@pytest.mark.asyncio
async def test_consent_can_be_withdrawn_and_given_again(client, sessionmaker_):
    user = await make_user(sessionmaker_, biometric_consent=False)
    async with sessionmaker_() as s:
        (await s.get(User, user.id)).identity_verified = True
        await s.commit()
    assert (await client.post(CONSENT, headers=auth(user))).status_code == 201

    assert (await client.delete(CONSENT, headers=auth(user))).status_code == 200
    assert (await client.get(CONSENT, headers=auth(user))).json()["consented"] is False
    refused = await client.post("/verification/intl/identity/selfie", files=SELFIE, headers=auth(user))
    assert refused.status_code == 403 and refused.json()["detail"]["code"] == "BIOMETRIC_CONSENT_REQUIRED"

    again = await client.post(CONSENT, headers=auth(user))
    assert again.json()["status"] == "recorded"
    async with sessionmaker_() as s:
        rows = (await s.scalars(select(BiometricConsent).where(BiometricConsent.user_id == user.id))).all()
        assert sorted(r.withdrawn_at is None for r in rows) == [False, True]  # the first stays as proof
        assert (await s.get(User, user.id)).identity_verified is True


@pytest.mark.asyncio
async def test_withdrawing_touches_nobody_elses_consent(client, sessionmaker_):
    me, other = await make_user(sessionmaker_), await make_user(sessionmaker_)
    assert (await client.delete(CONSENT)).status_code == 401
    await client.delete(CONSENT, headers=auth(me))
    await client.delete(CONSENT, headers=auth(me))  # nothing left to withdraw: not an error
    assert (await client.get(CONSENT, headers=auth(other))).json()["consented"] is True


@pytest.mark.asyncio
async def test_older_notifications_lose_the_names_not_the_news(client, sessionmaker_):
    tenant, landlord = await make_user(sessionmaker_), await make_user(sessionmaker_, role="landlord")
    prop = await make_property(sessionmaker_, landlord)
    async with sessionmaker_() as s:
        conv = Conversation(property_id=prop.id, landlord_id=landlord.id, tenant_id=tenant.id)
        s.add(conv)
        await s.flush()
        title = (await s.get(type(prop), prop.id)).title
        for old_title, old_message, url in (
            ("New Application Received", "Priya Sharma applied for Studio Canal", "/applications/received"),
            ("New message from Priya Sharma", "Priya ici, mon numéro est 06", f"/inbox?conversation={conv.id}"),
            ("New message from Priya Sharma", "Priya ici", f"/messages/{uuid.uuid4()}"),
            ("New question about Studio Canal", "Priya ici, est-ce calme ?", None),
            ("New Incident Report", "⚠️ Priya Sharma reported an incident: Fuite", "/disputes/x"),
            ("Response to Incident Report", "ℹ️ Priya Sharma responded to your report: Fuite", "/disputes/x"),
            ("New Matched Tenant", "🎯 Priya Sharma is a 90% match for your property", None),
            ("Lease ready to sign", "✍️ A lease is ready for your electronic signature.", None),
        ):
            s.add(Notification(user_id=landlord.id, type=NotificationType.SYSTEM, title=old_title,
                               message=old_message, action_url=url))
        await s.commit()

    _alembic("downgrade", "e8a1c3d5f7b9")
    _alembic("upgrade", "head")

    async with sessionmaker_() as s:
        rows = (await s.scalars(select(Notification).where(Notification.user_id == landlord.id))).all()
        stored = " ".join(f"{n.title} {n.message} {n.extra_data}" for n in rows)
    assert len(rows) == 8 and "Priya" not in stored and "Sharma" not in stored

    r = await client.get("/notifications?language=fr", headers=auth(landlord))
    assert r.status_code == 200, r.text
    shown = r.text
    for text in ("Quelqu'un a postulé pour « Studio Canal »", f"Quelqu'un vous a écrit au sujet de « {title} »",
                 "Quelqu'un a une question sur « Studio Canal »", "Quelqu'un a signalé un problème : Fuite",
                 "Quelqu'un a répondu à votre signalement : Fuite", "Someone wrote to you.",
                 "A lease is ready for your electronic signature"):
        assert text in shown, text
