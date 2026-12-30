"""Agency accounts: checked by a person before their listings go online, fees shown and capped."""

import asyncio
import hashlib
import uuid
from datetime import date, timedelta

import fitz
import pytest
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.models.agency import Agency
from app.models.inventory import Inventory
from app.models.property import Property
from app.models.user import User
from app.models.visits_and_leases import Lease
from app.services.agency_closure import close_expired_agencies
from app.services.esign import export_signature_evidence_pdf
from app.services.inventory_document import _report_html
from tests_integration.conftest import auth, make_application, make_property, make_slot, make_user
from tests_integration.test_lease_file import codes, files  # noqa: F401 (fixtures)
from tests_integration.test_official_leases import _create, _pdf, _read, _sign, _terms

pytestmark = pytest.mark.asyncio
SIREN = "123 456 782"
NEXT_YEAR = str(date.today() + timedelta(days=365))
DETAILS = {"siren": SIREN, "card_number": "CPI 4401 2026 000 000 001", "card_issuer": "CCI Nantes St-Nazaire",
           "card_expires_on": NEXT_YEAR, "guarantor": "Garant Exemple, 1 rue de Test, 75001 Paris"}
FEES = {"agency_fee_zone": "tendue", "agency_fee": 200, "agency_inventory_fee": 60}
COMPANY = {"valid": True, "denomination": "AGENCE EXEMPLE", "is_active": True, "dirigeants": []}


@pytest.fixture(autouse=True)
def outside(monkeypatch):
    """The company register's answer, and the emails sent."""
    world = {"company": dict(COMPANY), "emails": []}

    async def verify(_self, siren):
        assert siren == "123456782"
        return world["company"]

    async def send(to, subject, html, text, *_, **__):
        world["emails"].append((to, text))
    monkeypatch.setattr("app.services.french_government_api.FrenchGovernmentService.verify_entity", verify)
    monkeypatch.setattr("app.routers.reports.email_service.send_email", send)
    return world


async def _row(sm, model, row_id):
    async with sm() as s:
        return await s.get(model, row_id)


async def _set(sm, model, row_id, **fields):
    async with sm() as s:
        row = await s.get(model, row_id)
        for key, value in fields.items():
            setattr(row, key, value)
        await s.commit()


async def _agent(client, sm, checked=True):
    agent = await make_user(sm, role="property_manager")
    await _set(sm, User, agent.id, identity_verified=checked, bio="Une agence à Nantes.")
    return agent


async def _home(sm, agent, **fields):
    home = await make_property(sm, agent)
    await _set(sm, Property, home.id, **{"by_agency": True, "size_sqm": 20, "dpe_rating": "C", "furnished": True, "property_type": "studio",
                                         "photos": [{"url": "/x.jpg", "order": 0}], **fields})
    return home


async def _decide(client, admin, decision, reason=None, listed=None):
    listed = listed or (await client.get("/agencies/admin", headers=auth(admin))).json()
    return await client.post(f"/agencies/admin/{listed[0]['id']}/decision", headers=auth(admin),
                             json={"decision": decision, "reason": reason, "submitted_at": listed[0]["submitted_at"]})


async def test_a_listing_goes_online_only_once_the_agency_is_approved(client, sessionmaker_, outside):
    sm = sessionmaker_
    agent, admin = await _agent(client, sm), await make_user(sm, role="admin")
    home = await _home(sm, agent, **FEES)
    publish = lambda: client.post(f"/properties/{home.id}/publish", headers=auth(agent), json={})  # noqa: E731

    r = await publish()
    assert (r.status_code, r.json()["detail"]) == (422, "agency_not_approved")
    r = await client.put("/agencies/mine", json=DETAILS, headers=auth(agent))
    assert r.status_code == 200, r.text
    assert (r.json()["status"], r.json()["name"]) == ("pending", "AGENCE EXEMPLE")
    assert (await publish()).json()["detail"] == "agency_not_approved"

    assert (await _decide(client, admin, "approved")).status_code == 200
    assert outside["emails"][-1][0] == agent.email
    async with sm() as s:
        assert str(await s.scalar(select(Agency.approved_until))) == NEXT_YEAR
    r = await publish()
    assert r.status_code == 200, r.text
    seen = (await client.get(f"/properties/{home.id}")).json()
    assert (seen["by_agency"], seen["agency_name"], float(seen["agency_fee"])) == (True, "AGENCE EXEMPLE", 200)


async def test_changing_role_does_not_lift_the_agency_rules(client, sessionmaker_):
    agent = await _agent(client, sessionmaker_)
    r = await client.post("/properties", headers=auth(agent), json={
        "title": "Studio meublé Nantes", "property_type": "studio", "address_line1": "1 rue de Test", "city": "Nantes",
        "postal_code": "44000", "country": "France", "bedrooms": 1, "size_sqm": 20, "monthly_rent": 500, "by_agency": False})
    assert r.status_code in (200, 201), r.text
    home = r.json()["id"]
    assert r.json()["by_agency"] is True
    await _set(sessionmaker_, User, agent.id, role="landlord")
    r = await client.put(f"/properties/{home}", headers=auth(agent), json={"by_agency": False})
    r = await client.post(f"/properties/{home}/publish", headers=auth(agent), json={})
    assert r.json()["detail"] == "agency_not_approved"


async def test_an_agency_that_switches_role_still_lists_as_an_agency(client, sessionmaker_):
    agent = await _agent(client, sessionmaker_)
    await _set(sessionmaker_, User, agent.id, role="landlord", available_roles=["property_manager", "landlord"])
    r = await client.post("/properties", headers=auth(agent), json={
        "title": "Studio meublé Nantes", "property_type": "studio", "address_line1": "1 rue de Test", "city": "Nantes",
        "postal_code": "44000", "country": "France", "bedrooms": 1, "size_sqm": 20, "monthly_rent": 500})
    assert r.json()["by_agency"] is True
    assert (await client.get("/agencies/mine", headers=auth(agent))).status_code == 200


async def test_publishing_waits_for_a_decision_being_taken(client, sessionmaker_):
    sm = sessionmaker_
    agent, admin = await _agent(client, sm), await make_user(sm, role="admin")
    await client.put("/agencies/mine", json=DETAILS, headers=auth(agent))
    await _decide(client, admin, "approved")
    home = await _home(sm, agent, **FEES)
    async with sm() as deciding:
        agency = await deciding.scalar(select(Agency).where(Agency.user_id == agent.id).with_for_update())
        publishing = asyncio.create_task(client.post(f"/properties/{home.id}/publish", headers=auth(agent), json={}))
        await asyncio.sleep(0.5)
        assert not publishing.done()
        agency.status = "refused"
        await deciding.commit()
    assert (await publishing).json()["detail"] == "agency_not_approved"
    assert (await _row(sm, Property, home.id)).status != "active"


async def test_listings_go_offline_the_day_after_the_card_expires(client, sessionmaker_, outside):
    sm = sessionmaker_
    late, fine, admin = await _agent(client, sm), await _agent(client, sm), await make_user(sm, role="admin")
    homes = []
    for agent in (late, fine):
        await client.put("/agencies/mine", json=DETAILS, headers=auth(agent))
        homes.append(await _home(sm, agent, status="active", **FEES))
    own_home = await _home(sm, late, status="active", by_agency=False)
    async with sm() as s:
        for agency in await s.scalars(select(Agency)):
            agency.status = "approved"
            agency.approved_until = date.today() - timedelta(days=agency.user_id == late.id)
        await s.commit()
    # A later date nobody has checked yet buys no time.
    await client.put("/agencies/mine", json=DETAILS, headers=auth(late))
    outside["emails"].clear()

    async def close():
        async with sm() as s:
            return await close_expired_agencies(s)
    assert await close() == 1
    assert [(await _row(sm, Property, h.id)).status for h in (*homes, own_home)] == ["inactive", "active", "active"]
    assert [to for to, _ in outside["emails"]] == [late.email]
    assert await close() == 0


async def test_refusing_an_approved_agency_takes_its_listings_offline(client, sessionmaker_, outside):
    sm = sessionmaker_
    agent, admin, student = await _agent(client, sm), await make_user(sm, role="admin"), await make_user(sm)
    await client.put("/agencies/mine", json=DETAILS, headers=auth(agent))
    await _decide(client, admin, "approved")
    home = await _home(sm, agent, status="active", **FEES)
    own_home = await _home(sm, agent, status="active", by_agency=False)
    slot = await make_slot(sm, home, agent)
    await _set(sm, type(slot), slot.id, tenant_id=student.id, is_booked=True)

    assert (await _decide(client, admin, "refused", "court")).json()["detail"] == "agency_reason_needed"
    r = await _decide(client, admin, "refused", "La carte n'apparaît plus dans le registre public.")
    assert r.status_code == 200, r.text
    assert (await _row(sm, Property, home.id)).status == "inactive"
    assert (await _row(sm, Property, own_home.id)).status == "active"
    assert await _row(sm, type(slot), slot.id) is None
    assert any("registre public" in text for _, text in outside["emails"])
    mine = (await client.get("/agencies/mine", headers=auth(agent))).json()
    assert (mine["status"], "registre" in mine["decision_reason"]) == ("refused", True)
    assert (await client.get(f"/properties/{home.id}", headers=auth(agent))).json()["agency_name"] is None


async def test_an_approval_never_covers_details_the_admin_has_not_seen(client, sessionmaker_, outside):
    agent, admin = await _agent(client, sessionmaker_), await make_user(sessionmaker_, role="admin")
    await client.put("/agencies/mine", json=DETAILS, headers=auth(agent))
    seen = (await client.get("/agencies/admin", headers=auth(admin))).json()
    await client.put("/agencies/mine", json={**DETAILS, "card_number": "CPI 4401 2027 000 000 002"}, headers=auth(agent))
    r = await _decide(client, admin, "approved", listed=seen)
    assert (r.status_code, r.json()["detail"]) == (409, "agency_details_changed")
    assert [to for to, _ in outside["emails"]].count(admin.email) == 1  # told once while it waits


async def test_new_details_need_a_new_decision(client, sessionmaker_):
    sm = sessionmaker_
    agent, admin = await _agent(client, sm), await make_user(sm, role="admin")
    await client.put("/agencies/mine", json=DETAILS, headers=auth(agent))
    await _decide(client, admin, "approved")
    assert (await _decide(client, admin, "approved")).status_code == 409
    r = await client.put("/agencies/mine", json={**DETAILS, "card_number": "CPI 4401 2027 000 000 002"}, headers=auth(agent))
    assert (r.json()["status"], r.json()["decided_at"]) == ("pending", None)


@pytest.mark.parametrize("company,code,detail", [
    ({"valid": False, "error": "SIREN not found in national register"}, 422, "agency_company_unknown"),
    ({"valid": False, "error": "API error: 500"}, 503, "agency_register_unavailable"),
    ({**COMPANY, "is_active": False}, 422, "agency_company_closed"),
])
async def test_the_company_register_is_asked(client, sessionmaker_, outside, company, code, detail):
    outside["company"] = company
    r = await client.put("/agencies/mine", json=DETAILS, headers=auth(await _agent(client, sessionmaker_)))
    assert (r.status_code, r.json()["detail"]) == (code, detail)


async def test_who_may_do_what(client, sessionmaker_):
    sm = sessionmaker_
    landlord, agent, admin = await make_user(sm, role="landlord"), await _agent(client, sm, checked=False), await make_user(sm, role="admin")
    assert (await client.put("/agencies/mine", json=DETAILS, headers=auth(landlord))).status_code == 403
    assert (await client.get("/agencies/admin", headers=auth(agent))).status_code == 403
    expired = {**DETAILS, "card_expires_on": str(date.today() - timedelta(days=1))}
    assert (await client.put("/agencies/mine", json=expired, headers=auth(agent))).json()["detail"] == "agency_card_expired"
    await client.put("/agencies/mine", json=DETAILS, headers=auth(agent))
    r = await _decide(client, admin, "approved")
    assert (r.status_code, r.json()["detail"]) == (409, "agency_identity_needed")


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

    owner = {"owner_name": "Anil Sharma", "agency_address": "2 rue de Test, 44000 Nantes", "mandate_held": True,
             "owner_fee": 199, "owner_inventory_fee": 60, "surface": 20, "dpe_class": "C"}
    r = await _create(client, agent, application, _terms(**owner))
    assert r.status_code == 422 and any("plus que le propriétaire" in reason for reason in r.json()["detail"]["reasons"])
    r = await _create(client, agent, application, _terms(**{**owner, "owner_fee": 300}))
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


async def test_fees_stay_within_the_law_once_online(client, sessionmaker_):
    agent = await _agent(client, sessionmaker_)
    home = await _home(sessionmaker_, agent, status="active", **FEES)
    r = await client.put(f"/properties/{home.id}", headers=auth(agent), json={"agency_fee": 250})
    assert (r.status_code, r.json()["detail"]) == (422, "agency_fees_over_cap")
    assert float((await _row(sessionmaker_, Property, home.id)).agency_fee) == 200


async def test_erasing_the_account_erases_the_agency(client, sessionmaker_):
    agent = await _agent(client, sessionmaker_)
    await client.put("/agencies/mine", json=DETAILS, headers=auth(agent))
    exported = (await client.get("/gdpr/export", headers=auth(agent))).json()
    assert exported["agency"][0]["card_number"] == DETAILS["card_number"]
    r = await client.delete("/gdpr/delete", headers=auth(agent))
    assert r.status_code == 200, r.text
    async with sessionmaker_() as s:
        from sqlalchemy import func, select
        assert await s.scalar(select(func.count(Agency.id)).where(Agency.user_id == agent.id)) == 0
