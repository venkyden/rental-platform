"""Leases an agency writes or uploads, and signs for the owner."""

import hashlib
import uuid

import fitz
import pytest
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.models.inventory import Inventory
from app.models.user import User
from app.models.visits_and_leases import Lease
from app.services.esign import export_signature_evidence_pdf
from app.services.inventory_document import _report_html
from tests_integration.conftest import auth, make_application, make_user
from tests_integration.test_agencies import DETAILS, FEES, NEXT_YEAR, _agent, _decide, _home, _row, _set, outside  # noqa: F401
from tests_integration.test_lease_file import codes, files  # noqa: F401 (fixtures)
from tests_integration.test_official_leases import _create, _pdf, _read, _sign, _terms

pytestmark = pytest.mark.asyncio
OWNER = {"owner_name": "Anil Sharma", "agency_address": "2 rue de Test, 44000 Nantes", "mandate_held": True,
         "owner_fee": 300, "owner_inventory_fee": 60, "surface": 20, "dpe_class": "C"}


async def test_only_an_approved_agency_writes_the_official_lease(client, sessionmaker_):
    agent, student = await _agent(client, sessionmaker_), await make_user(sessionmaker_)
    home = await _home(sessionmaker_, agent, status="active", **FEES)
    application = await make_application(sessionmaker_, student, home, status="approved")
    r = await client.get(f"/leases/official/form?application_id={application.id}", headers=auth(agent))
    assert (r.status_code, r.json()["agency"]) == (200, None) and "validée" in r.json()["agency_problem"]
    r = await client.post("/leases/official/preview", headers=auth(agent),
                          json={"application_id": str(application.id), "terms": _terms()})
    assert r.status_code == 409


async def test_an_agency_that_is_not_approved_neither_opens_nor_signs_its_own_lease(client, sessionmaker_, codes, files):  # noqa: F811
    sm = sessionmaker_
    agent, student, admin = await _agent(client, sm), await make_user(sm), await make_user(sm, role="admin")
    home = await _home(sm, agent, status="active", **FEES)
    application = await make_application(sm, student, home, status="approved")
    own = {"application_id": str(application.id), "lease_type": "meuble", "start_date": NEXT_YEAR, "rent_override": 500,
           "charges_override": 0, "deposit_override": 500}
    r = await client.post("/leases/create", headers=auth(agent), json=own)
    assert r.status_code == 403 and "validée" in r.json()["detail"]

    await client.put("/agencies/mine", json=DETAILS, headers=auth(agent))
    await _decide(client, admin, "approved")
    r = await client.post("/leases/create", headers=auth(agent), json=own)
    assert r.status_code == 200, r.text
    lease_id = r.json()["lease_id"]
    r = await client.post(f"/esign/leases/{lease_id}/document", headers=auth(agent),
                          files={"file": ("bail.pdf", _pdf("Bail"), "application/pdf")})
    assert r.status_code == 201, r.text
    assert (await client.get(f"/esign/leases/{lease_id}/status", headers=auth(agent))).json()["for_owner"] is True
    await _decide(client, admin, "refused", "La carte n'apparaît plus au registre public.")
    row = await _row(sm, Lease, uuid.UUID(lease_id))
    r = await client.post(f"/esign/leases/{lease_id}/sign-code", headers=auth(agent), json={"document_hash": row.document_hash})
    assert r.status_code == 403 and "validée" in r.json()["detail"]
    r = await client.post(f"/esign/leases/{lease_id}/sign", headers=auth(agent), json={
        "document_hash": row.document_hash, "typed_name": "Test", "consent": True, "mandate": True, "code": "000000"})
    assert r.status_code == 403


async def test_the_lease_names_the_owner_and_the_agency_signs_for_them(client, sessionmaker_, codes, files):  # noqa: F811
    sm = sessionmaker_
    agent, student, admin = await _agent(client, sm), await make_user(sm), await make_user(sm, role="admin")
    await _set(sm, User, student.id, identity_verified=True)
    await client.put("/agencies/mine", json=DETAILS, headers=auth(agent))
    await _decide(client, admin, "approved")
    home = await _home(sm, agent, status="active", **FEES)
    application = await make_application(sm, student, home, status="approved")
    form = (await client.get(f"/leases/official/form?application_id={application.id}", headers=auth(agent))).json()
    assert (form["agency"]["name"], form["agency_problem"]) == ("AGENCE EXEMPLE", None)

    r = await _create(client, agent, application, _terms(**{**OWNER, "owner_fee": 199}))
    assert r.status_code == 422 and any("plus que le propriétaire" in reason for reason in r.json()["detail"]["reasons"])
    r = await _create(client, agent, application, _terms(**OWNER))
    assert r.status_code == 201, r.text
    lease_id = r.json()["lease_id"]
    _, text = await _read(client, student, lease_id)
    for said in ("Anil Sharma, 3 quai de la Fosse", "AGENCE EXEMPLE, 2 rue de Test", agent.full_name, DETAILS["card_number"],
                 DETAILS["guarantor"], "10,09 €/m2", "300,00 € TTC", "200,00 € TTC", "représenté par son mandataire"):
        assert said in text, said

    content, _ = await _read(client, student, lease_id)
    await _sign(client, student, lease_id, codes, content)
    read = {"document_hash": hashlib.sha256(content).hexdigest()}
    r = await client.post(f"/esign/leases/{lease_id}/sign", headers=auth(agent), json={
        **read, "typed_name": "Test", "consent": True, "code": "000000"})
    assert r.status_code == 400 and "mandat" in r.json()["detail"]
    assert (await _sign(client, agent, lease_id, codes, content, mandate=True))["fully_signed"] is True
    manifest = (await _row(sm, Lease, uuid.UUID(lease_id))).esign_manifest
    assert "mandat par écrit" in next(e["consent"] for e in manifest["signatures"] if e["party"] == "landlord")
    assert {e["party"]: e.get("for_owner", False) for e in manifest["signatures"]} == {"tenant": False, "landlord": True}
    with fitz.open(stream=export_signature_evidence_pdf(manifest)) as proof:
        assert "Mandataire du" in " ".join(page.get_text() for page in proof)

    report = await client.post("/inventory/", headers=auth(agent), json={"lease_id": lease_id, "type": "move_in"})
    assert report.status_code in (200, 201), report.text
    async with sm() as s:
        saved = await s.scalar(select(Inventory).options(
            selectinload(Inventory.lease).options(selectinload(Lease.property), selectinload(Lease.landlord), selectinload(Lease.tenant)),
            selectinload(Inventory.items)))
        shown = _report_html(saved, None, {})
    assert "Anil Sharma" in shown and "Personne mandatée" in shown


async def test_a_student_cannot_complete_a_lease_once_the_agency_is_refused(client, sessionmaker_, codes, files):  # noqa: F811
    sm = sessionmaker_
    agent, student, admin = await _agent(client, sm), await make_user(sm), await make_user(sm, role="admin")
    await _set(sm, User, student.id, identity_verified=True)
    await client.put("/agencies/mine", json=DETAILS, headers=auth(agent))
    await _decide(client, admin, "approved")
    home = await _home(sm, agent, status="active", **FEES)
    application = await make_application(sm, student, home, status="approved")
    r = await _create(client, agent, application, _terms(**OWNER))
    lease_id = r.json()["lease_id"]
    content, _ = await _read(client, student, lease_id)
    await _sign(client, agent, lease_id, codes, content, mandate=True)
    await _decide(client, admin, "refused", "La carte n'apparaît plus au registre public.")

    read = {"document_hash": hashlib.sha256(content).hexdigest()}
    for step, more in (("sign-code", {}), ("sign", {"typed_name": "Test", "consent": True, "code": "000000"})):
        r = await client.post(f"/esign/leases/{lease_id}/{step}", headers=auth(student), json={**read, **more})
        assert r.status_code == 403 and "L'agence" in r.json()["detail"]
    assert (await _row(sm, Lease, uuid.UUID(lease_id))).status == "awaiting_signatures"
