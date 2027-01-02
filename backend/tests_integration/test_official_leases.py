"""Writing, correcting and cancelling the official lease, against a real database."""
import base64
import hashlib
import json
import uuid
from datetime import timedelta

import fitz
import pytest
from sqlalchemy import func, select

from app.core.timeutils import utcnow
from app.models.application import Application
from app.models.messages import Message
from app.models.notification import Notification
from app.models.property import Property
from app.models.user import User
from app.models.visits_and_leases import Lease
from app.services.lease_rules import FURNISHED_REQUIRED_ITEMS
from tests_integration.conftest import auth, make_application, make_property, make_user
from tests_integration.test_lease_file import codes, files  # noqa: F401 (fixtures)

START = (utcnow().date() + timedelta(days=30)).isoformat()


def _pdf(text):
    doc = fitz.open()
    doc.new_page().insert_text((72, 72), text)
    return doc.tobytes()


DPE, ERP = _pdf("Mon DPE"), _pdf("Mon ERP")


def _terms(**changes):
    return {**dict(
        lease_type="meuble", start_date=START, landlord_kind="personne_physique", landlord_address="3 quai de la Fosse, 44000 Nantes",
        fiscal_id="441090123456", building="collectif", ownership="copropriete", built="depuis 2005",
        surface=21.5, rooms=1, heating="individuel", hot_water="individuelle", dpe_class="D",
        energy_cost="entre 480 € et 700 €", energy_year="2023", rent=540, charges=40,
        charges_mode="provisions", deposit=1080, furnished_items=list(FURNISHED_REQUIRED_ITEMS)), **changes}


async def _setup(client, *, landlord_checked=True, tenant_checked=True, status="approved", **home):
    sm = client._sessionmaker
    landlord, tenant = await make_user(sm, "landlord"), await make_user(sm, "tenant")
    prop = await make_property(sm, landlord, status="active")
    application = await make_application(sm, tenant, prop, status=status)
    async with sm() as s:
        (await s.get(User, landlord.id)).identity_verified = landlord_checked
        (await s.get(User, tenant.id)).identity_verified = tenant_checked
        row = await s.get(Property, prop.id)
        row.furnished = True
        for name, value in home.items():
            setattr(row, name, value)
        await s.commit()
    return landlord, tenant, prop, application


def _form(terms, annexes, **more):
    return {"data": {"terms": json.dumps(terms), "kinds": list(annexes), **more},
            "files": [("files", (f"{kind}.pdf", content, "application/pdf")) for kind, content in annexes.items()]}


async def _create(client, landlord, application, terms=None, annexes=None):
    return await client.post("/leases/official", headers=auth(landlord), **_form(
        terms or _terms(), {"dpe": DPE, "erp": ERP} if annexes is None else annexes,
        application_id=str(application.id)))


async def _read(client, user, lease_id):
    r = await client.get(f"/leases/{lease_id}/download", headers=auth(user))
    assert r.status_code == 200, r.text
    with fitz.open(stream=r.content) as doc:
        return r.content, " ".join(" ".join(page.get_text().split()) for page in doc)


async def _row(client, model, key):
    async with client._sessionmaker() as s:
        return await s.get(model, key)


async def test_the_form_starts_from_the_listing(client):
    landlord, tenant, prop, application = await _setup(
        client, charges=100, charges_included=True, dpe_rating="C", size_sqm=30, construction_year=1960)
    r = await client.get(f"/leases/official/form?application_id={application.id}", headers=auth(landlord))
    assert r.status_code == 200, r.text
    form = r.json()
    assert form["tenant_name"] == tenant.full_name and form["tenant_checked"] is True
    assert form["address"] == "1 rue de Test, 44000 Nantes"
    known = form["answers"]
    # 900 € with charges included: 800 € of rent, and the deposit follows the rent alone.
    assert (known["rent"], known["charges"], known["deposit"]) == (800, 100, 1600)
    assert (known["dpe_class"], known["surface"], known["built"]) == ("C", 30, "de 1949 à 1974")


async def test_a_preview_says_what_is_missing_and_saves_nothing(client):
    landlord, _, _, application = await _setup(client)
    r = await client.post("/leases/official/preview", headers=auth(landlord), json={
        "application_id": str(application.id), "terms": _terms(), "annexes": ["dpe"]})
    assert r.status_code == 200, r.text
    with fitz.open(stream=base64.b64decode(r.json()["pdf"])) as doc:
        assert "PROJET" in doc[0].get_text()
    assert r.json()["missing"] == [] and r.json()["reports_missing"] == ["État des risques (ERP)"]
    async with client._sessionmaker() as s:
        assert await s.scalar(select(func.count()).select_from(Lease)) == 0


async def test_both_parties_get_the_lease_that_was_written(client, files):  # noqa: F811
    landlord, tenant, _, application = await _setup(client)
    r = await _create(client, landlord, application)
    assert r.status_code == 201, r.text
    lease_id = r.json()["lease_id"]
    content, text = await _read(client, tenant, lease_id)
    for words in (tenant.full_name, landlord.full_name, "1 rue de Test, 44000 Nantes", "540,00 €"):
        assert words in text
    for kind, said in (("dpe", "Mon DPE"), ("erp", "Mon ERP"), ("notice", "CONTENU DE LA NOTICE")):
        joined = await client.get(f"/leases/{lease_id}/files/{kind}", headers=auth(tenant))
        assert hashlib.sha256(joined.content).hexdigest()[:32] in text  # what is signed names this very file
        with fitz.open(stream=joined.content) as doc:
            assert said in " ".join(" ".join(page.get_text().split()) for page in doc)
    stranger = await make_user(client._sessionmaker, "tenant")
    assert (await client.get(f"/leases/{lease_id}/files/dpe", headers=auth(stranger))).status_code == 403
    assert (await client.get(f"/leases/{lease_id}/files/plomb", headers=auth(tenant))).status_code == 404
    assert "PROJET" not in text
    assert (await _read(client, landlord, lease_id))[0] == content
    lease = await _row(client, Lease, lease_id)
    assert (lease.status, lease.document_source, lease.template_version) == ("awaiting_signatures", "generated", "2026.10")
    assert float(lease.rent_amount) == 540
    assert (await _row(client, Application, application.id)).status == "lease_created"
    async with client._sessionmaker() as s:
        assert await s.scalar(select(Notification.id).where(Notification.user_id == tenant.id))
        ready = await s.scalar(select(Message).where(Message.message_type == "lease_generated"))
        assert ready.extra_data == {"lease_id": lease_id}
        # The answers are personal data: unreadable in the database itself.
        from sqlalchemy import text as sql
        assert "Fosse" not in (await s.execute(sql("SELECT terms FROM leases"))).scalar_one()
    assert (await _create(client, landlord, application)).status_code == 409  # one lease at a time


@pytest.mark.parametrize("terms, annexes, words", [
    ({}, {"dpe": DPE, "erp": b"not a pdf"}, "PDF lisible"),
    ({"deposit": 2000}, None, "dépôt de garantie"),
    ({"dpe_class": "E"}, None, "classe énergie D"),
    ({"start_date": "2020-01-01"}, None, "déjà passée"),
])
async def test_a_lease_that_can_not_stand_is_refused(client, files, terms, annexes, words):  # noqa: F811
    landlord, _, _, application = await _setup(client, dpe_rating="D")
    r = await _create(client, landlord, application, _terms(**terms), annexes)
    assert r.status_code == 422, r.text
    assert words in " ".join(r.json()["detail"]["reasons"])
    assert files == {}
    assert (await _row(client, Application, application.id)).status == "approved"


async def test_wrong_answers_name_their_fields(client):
    landlord, _, _, application = await _setup(client)
    r = await _create(client, landlord, application, _terms(fiscal_id="12", rent=0))
    assert r.status_code == 422 and r.json()["detail"]["fields"] == ["fiscal_id", "rent"]
    r = await _create(client, landlord, application, _terms(heating="collectif"))
    assert "Chauffage collectif" in r.json()["detail"]["reasons"][0]


async def test_a_class_f_home_is_not_relet_at_a_higher_rent(client):
    landlord, _, _, application = await _setup(client, dpe_rating="F", previous_tenant_rent=500)
    r = await _create(client, landlord, application, _terms(dpe_class="F"))
    assert r.status_code == 422 and "loyer précédent" in " ".join(r.json()["detail"]["reasons"])


async def test_a_tenant_whose_name_is_not_checked_waits(client, files):  # noqa: F811
    landlord, _, _, application = await _setup(client, tenant_checked=False)
    r = await _create(client, landlord, application)
    assert r.status_code == 422 and "identité" in r.json()["detail"]["reasons"][0]


async def test_only_the_checked_landlord_of_an_accepted_application(client):
    landlord, tenant, _, application = await _setup(client, tenant_checked=False)
    for user in (tenant, await make_user(client._sessionmaker, "landlord")):
        assert (await _create(client, user, application)).status_code == 403  # identity not checked, or
        async with client._sessionmaker() as s:
            (await s.get(User, user.id)).identity_verified = True
            await s.commit()
        assert (await _create(client, user, application)).status_code == 404  # not their home
        r = await client.get(f"/leases/official/form?application_id={application.id}", headers=auth(user))
        assert r.status_code == 404
    landlord, _, _, pending = await _setup(client, status="pending")
    assert (await _create(client, landlord, pending)).status_code == 409
    assert (await client.post(f"/leases/{uuid.uuid4()}/cancel", headers=auth(landlord))).status_code == 404


async def _sign(client, user, lease_id, codes, content, **more):  # noqa: F811
    read = {"document_hash": hashlib.sha256(content).hexdigest()}
    assert (await client.post(f"/esign/leases/{lease_id}/sign-code", headers=auth(user), json=read)).status_code == 200
    r = await client.post(f"/esign/leases/{lease_id}/sign", headers=auth(user), json={
        **read, "typed_name": "Test", "consent": True, "code": codes[user.email], **more})
    assert r.status_code == 200, r.text
    return r.json()


async def test_a_correction_replaces_the_file_and_asks_for_new_signatures(client, files, codes):  # noqa: F811
    landlord, tenant, _, application = await _setup(client)
    lease_id = (await _create(client, landlord, application)).json()["lease_id"]
    before, _ = await _read(client, tenant, lease_id)
    await _sign(client, tenant, lease_id, codes, before)

    form = (await client.get(f"/leases/official/form?lease_id={lease_id}", headers=auth(landlord))).json()
    assert form["answers"]["fiscal_id"] == "441090123456" and sorted(form["annexes"]) == ["dpe", "erp"]

    # The state of risks is replaced; the energy report is kept without sending it again.
    r = await client.put(f"/leases/official/{lease_id}", headers=auth(landlord),
                         **_form(_terms(rent=520, deposit=1040), {"erp": _pdf("Nouvel ERP")}, keep=["dpe", "erp"]))
    assert r.status_code == 200, r.text
    after, text = await _read(client, tenant, lease_id)
    assert "520,00 €" in text and hashlib.sha256(ERP).hexdigest()[:32] not in text
    assert len(files) == 4  # the lease, the notice and its two annexes, nothing left behind
    lease = await _row(client, Lease, lease_id)
    assert lease.tenant_signature is None and lease.signature_data["esign_audit"] == []
    bell = (await client.get("/notifications?language=en", headers=auth(tenant))).text
    assert "Your lease was changed" in bell

    await _sign(client, tenant, lease_id, codes, after)
    assert (await _sign(client, landlord, lease_id, codes, after))["fully_signed"] is True
    r = await client.put(f"/leases/official/{lease_id}", headers=auth(landlord), **_form(_terms(), {}, keep=["dpe", "erp"]))
    assert r.status_code == 409  # signed: nothing left to correct
    assert (await client.post(f"/leases/{lease_id}/cancel", headers=auth(landlord))).status_code == 409
    proof = await client.get(f"/esign/leases/{lease_id}/evidence.pdf", headers=auth(tenant))
    with fitz.open(stream=proof.content) as doc:
        text = " ".join(" ".join(page.get_text().split()) for page in doc)
    assert "Contrat type officiel" in text and "réponses et annexes du bailleur non contrôlées" in text and "non rédigé par Roomivo" not in text


async def test_cancelling_deletes_the_files_and_reopens_the_application(client, files):  # noqa: F811
    landlord, tenant, prop, application = await _setup(client)
    lease_id = (await _create(client, landlord, application)).json()["lease_id"]
    assert (await client.post(f"/leases/{lease_id}/cancel", headers=auth(tenant))).status_code == 404
    r = await client.post(f"/leases/{lease_id}/cancel", headers=auth(landlord))
    assert r.status_code == 200, r.text
    assert files == {}
    lease = await _row(client, Lease, lease_id)
    assert (lease.status, lease.terms, lease.document_hash) == ("cancelled", None, None)
    assert (await _row(client, Application, application.id)).status == "approved"
    assert (await client.get(f"/leases/{lease_id}/download", headers=auth(tenant))).status_code == 409
    assert "The lease is cancelled" in (await client.get("/notifications?language=en", headers=auth(tenant))).text
    r = await client.post(f"/esign/leases/{lease_id}/document", headers=auth(landlord),
                          files={"file": ("bail.pdf", DPE, "application/pdf")})
    assert r.status_code == 409
    # A cancelled lease keeps no door open to the address once the student has left.
    assert (await _create(client, landlord, application)).status_code == 201


async def test_a_cancelled_lease_no_longer_shows_the_street(client, files):  # noqa: F811
    from app.services.listing_privacy import streets_open_to
    landlord, tenant, prop, application = await _setup(client)
    lease_id = (await _create(client, landlord, application)).json()["lease_id"]
    async with client._sessionmaker() as s:
        assert await streets_open_to(s, tenant.id, [prop.id]) == {prop.id}
    await client.post(f"/leases/{lease_id}/cancel", headers=auth(landlord))
    async with client._sessionmaker() as s:
        (await s.get(Application, application.id)).status = "withdrawn"
        await s.commit()
        assert await streets_open_to(s, tenant.id, [prop.id]) == set()


async def test_a_cancelled_lease_no_longer_gives_the_position(client, files):  # noqa: F811
    landlord, tenant, _, application = await _setup(client, latitude=47.2, longitude=-1.55)
    lease_id = (await _create(client, landlord, application)).json()["lease_id"]

    async def positions(user):
        one = (await client.get(f"/leases/{lease_id}", headers=auth(user))).json()
        many = (await client.get("/leases/", headers=auth(user))).json()
        return [bool(answer["property_location"]) for answer in (one, many[0])]

    assert await positions(tenant) == [True] * 2
    await client.post(f"/leases/{lease_id}/cancel", headers=auth(landlord))
    async with client._sessionmaker() as s:
        (await s.get(Application, application.id)).status = "withdrawn"
        await s.commit()
    assert await positions(tenant) == [False] * 2
    assert await positions(landlord) == [True] * 2


async def test_reports_kept_from_before_count_towards_the_limit(client, files, monkeypatch):  # noqa: F811
    landlord, _, _, application = await _setup(client)
    lease_id = (await _create(client, landlord, application)).json()["lease_id"]
    before = dict(files)
    monkeypatch.setattr("app.routers.official_leases.MAX_ANNEXES_MB", (len(DPE) + len(ERP) + 10) / 1024 / 1024)
    r = await client.put(f"/leases/official/{lease_id}", headers=auth(landlord),
                         **_form(_terms(), {"amiante": _pdf("Amiante")}, keep=["dpe", "erp"]))
    assert r.status_code == 422 and "au total" in r.json()["detail"]["reasons"][0]
    assert files == before


async def test_a_token_in_the_address_does_not_open_a_lease(client):
    landlord = await make_user(client._sessionmaker, "landlord")
    token = auth(landlord)["Authorization"].split()[1]
    assert (await client.get(f"/leases/{uuid.uuid4()}/download?token={token}")).status_code == 401
