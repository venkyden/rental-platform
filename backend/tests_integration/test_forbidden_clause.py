"""The landlord's own lease: a listed forbidden wording stops the signature until it is corrected or a person lifts it."""

import fitz
import pytest

from app.models.visits_and_leases import Lease
from app.services.email import email_service
from tests_integration.conftest import auth, make_user
from tests_integration.test_lease_file import _hash, _lease, _upload, codes, files  # noqa: F401 (fixtures)
from tests_integration.test_official_leases import START, _form, _setup, _terms

pytestmark = pytest.mark.asyncio
BODY = "Contrat de location soumis a la loi du 6 juillet 1989 entre le bailleur et le locataire. " * 4


def _pdf(clause=""):
    with fitz.open() as doc:
        doc.new_page().insert_textbox(fitz.Rect(40, 40, 550, 800), BODY + clause)
        return doc.tobytes()


@pytest.fixture
def mail(monkeypatch):
    sent = []

    async def send_email(to, subject, html, text=None, **_):
        sent.append((to, subject))
        return True
    monkeypatch.setattr(email_service, "send_email", send_email)
    return sent


@pytest.fixture
async def stopped(client, files, codes, mail):  # noqa: F811
    landlord, tenant, lease_id = await _lease(client)
    pdf = _pdf("Le locataire renonce a tout recours contre le bailleur.")
    assert (await _upload(client, landlord, lease_id, pdf)).status_code == 201
    return landlord, tenant, lease_id, _hash(pdf)


async def _ask_code(client, user, lease_id, digest):
    return (await client.post(f"/esign/leases/{lease_id}/sign-code", headers=auth(user), json={"document_hash": digest})).status_code


async def _status(client, user, lease_id):
    return (await client.get(f"/esign/leases/{lease_id}/status", headers=auth(user))).json()


async def _told(client, tenant):
    answer = (await client.get("/notifications", headers=auth(tenant))).json()
    rows = answer if isinstance(answer, list) else answer.get("notifications", answer.get("items", []))
    return len(rows)


async def test_nobody_signs_and_the_tenant_is_not_called_to_sign(client, stopped):
    landlord, tenant, lease_id, digest = stopped
    for user in (landlord, tenant):
        assert await _ask_code(client, user, lease_id, digest) == 409
        r = await client.post(f"/esign/leases/{lease_id}/sign", headers=auth(user), json={
            "typed_name": "Test", "consent": True, "code": "123456", "document_hash": digest})
        assert r.status_code == 409
        shown = await _status(client, user, lease_id)
        assert "renonce a tout recours" in shown["blocked"][0]["passage"]
    assert await _told(client, tenant) == 0


async def test_a_corrected_file_can_be_signed_and_the_tenant_is_told(client, stopped):
    landlord, tenant, lease_id, _ = stopped
    fixed = _pdf()
    assert (await _upload(client, landlord, lease_id, fixed)).status_code == 201
    assert (await _status(client, tenant, lease_id))["blocked"] == []
    assert await _ask_code(client, tenant, lease_id, _hash(fixed)) == 200
    assert await _told(client, tenant) >= 1


async def test_a_sentence_that_rules_the_clause_out_is_lifted_by_a_person(client, stopped, mail):
    landlord, tenant, lease_id, digest = stopped
    admin = await make_user(client._sessionmaker, "admin")
    url = f"/esign/leases/{lease_id}/reading-error"
    assert (await client.post(url, headers=auth(tenant))).status_code == 403
    assert (await client.post(url, headers=auth(landlord))).json() == {"review": "asked"}
    assert (await client.post(url, headers=auth(landlord))).status_code == 409
    assert admin.email in [to for to, _ in mail]

    assert (await client.get("/admin/lease-reviews", headers=auth(landlord))).status_code == 403
    assert (await client.get("/admin/overview", headers=auth(admin))).json()["lease_reviews_waiting"] == 1
    waiting = (await client.get("/admin/lease-reviews", headers=auth(admin))).json()
    assert [w["lease_id"] for w in waiting] == [str(lease_id)]

    decide = f"/admin/lease-reviews/{lease_id}"
    assert (await client.post(decide, headers=auth(admin), json={"misread": True, "document_hash": "other"})).status_code == 409
    r = await client.post(decide, headers=auth(admin), json={"misread": True, "document_hash": digest})
    assert r.json() == {"review": "lifted"}
    assert landlord.email in [to for to, _ in mail]
    assert await _ask_code(client, tenant, lease_id, digest) == 200
    assert await _told(client, tenant) >= 1
    log = (await client.get("/admin/log", headers=auth(admin))).json()
    assert log[0]["action"] == "lease_passage_misread"


async def test_a_passage_that_imposes_the_clause_stays_stopped(client, stopped):
    landlord, _, lease_id, digest = stopped
    admin = await make_user(client._sessionmaker, "admin")
    await client.post(f"/esign/leases/{lease_id}/reading-error", headers=auth(landlord))
    await client.post(f"/admin/lease-reviews/{lease_id}", headers=auth(admin), json={"misread": False, "document_hash": digest})
    assert (await _status(client, landlord, lease_id))["review"] == "kept"
    assert await _ask_code(client, landlord, lease_id, digest) == 409
    async with client._sessionmaker() as s:
        assert (await s.get(Lease, lease_id)).status == "awaiting_signatures"


async def test_a_list_too_long_to_show_whole_is_never_lifted(client, files, codes, mail):  # noqa: F811
    landlord, _, lease_id = await _lease(client)
    assert (await _upload(client, landlord, lease_id, _pdf("Frais de relance. " * 60))).status_code == 201
    assert len((await _status(client, landlord, lease_id))["blocked"]) == 20
    assert (await client.post(f"/esign/leases/{lease_id}/reading-error", headers=auth(landlord))).status_code == 409


async def test_an_uploaded_lease_is_redone_with_what_was_agreed(client, files):  # noqa: F811
    landlord, tenant, _, application = await _setup(client, size_sqm=21)
    made = await client.post("/leases/create", headers=auth(landlord), json={
        "application_id": str(application.id), "lease_type": "etudiant", "start_date": START,
        "rent_override": 512, "charges_override": 33, "deposit_override": 700})
    lease_id = made.json()["lease_id"]
    assert (await _upload(client, landlord, lease_id, _pdf("Les frais de quittance sont payes par le locataire."))).status_code == 201
    status = (await client.get(f"/esign/leases/{lease_id}/status", headers=auth(landlord))).json()
    assert status["blocked"] and status["lease_type"] == "etudiant"

    answers = (await client.get(f"/leases/official/form?lease_id={lease_id}", headers=auth(landlord))).json()["answers"]
    assert {k: answers[k] for k in ("start_date", "rent", "charges", "deposit", "lease_type")} == {
        "start_date": START, "rent": 512, "charges": 33, "deposit": 700, "lease_type": "etudiant"}
    assert "listed_total" not in answers and answers["surface"]

    redone = await client.put(f"/leases/official/{lease_id}", headers=auth(landlord),
                              **_form(_terms(lease_type="etudiant"), {}))
    assert redone.status_code == 200, redone.text
    status = (await client.get(f"/esign/leases/{lease_id}/status", headers=auth(tenant))).json()
    assert status["document_source"] == "generated" and status["blocked"] == []
