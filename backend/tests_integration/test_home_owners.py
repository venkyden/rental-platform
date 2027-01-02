"""Who owns the home: asked with the listing, private, and where the lease starts from."""

import pytest

from app.models.property import Property
from app.models.user import User
from tests_integration.conftest import auth, make_application, make_property, make_user

pytestmark = pytest.mark.asyncio
SCI = {"kind": "sci_familiale", "company_name": "SCI des Essais", "siren": "123 456 782"}
STORED = {**SCI, "siren": "123456782"}
HOME = {"title": "Studio près du canal", "property_type": "studio", "address_line1": "1 rue de Test", "city": "Nantes",
        "postal_code": "44000", "bedrooms": 0, "monthly_rent": 540, "latitude": 47.2, "longitude": -1.5}


@pytest.fixture(autouse=True)
def register(monkeypatch):
    world = {"company": {"valid": True, "denomination": "SCI DES ESSAIS", "is_active": True,
                         "dirigeants": [{"prenoms": "Priya", "nom": "SHARMA", "qualite": "Gérant"}]}}

    async def verify(_self, _siren):
        return world["company"]

    async def nowhere(_home):
        return None
    monkeypatch.setattr("app.services.french_government_api.FrenchGovernmentService.verify_entity", verify)
    monkeypatch.setattr("app.routers.properties._place_on_map", nowhere)
    return world


async def _update(sm, model, row_id, **fields):
    async with sm() as s:
        row = await s.get(model, row_id)
        for name, value in fields.items():
            setattr(row, name, value)
        await s.commit()


async def _asked(client, user, home_id=None):
    r = await client.get("/home-owners", params={"property_id": str(home_id)} if home_id else {}, headers=auth(user))
    assert r.status_code == 200, r.text
    return r.json()["owner"]


async def test_the_answer_is_kept_for_the_landlord_alone(client):
    sm = client._sessionmaker
    landlord, other = await make_user(sm, "landlord"), await make_user(sm, "landlord")
    assert await _asked(client, landlord) is None
    r = await client.post("/properties", json={**HOME, "owner": SCI}, headers=auth(landlord))
    assert r.status_code == 201, r.text
    home_id = r.json()["id"]
    await _update(sm, Property, home_id, status="active")

    assert await _asked(client, landlord, home_id) == STORED
    assert await _asked(client, landlord) == STORED  # the next listing starts from it
    assert await _asked(client, other, home_id) is None and await _asked(client, other) is None
    assert (await client.get("/home-owners")).status_code == 401

    tenant = await make_user(sm, "tenant")
    await make_application(sm, tenant, await _get(sm, home_id), status="approved")
    for headers in ({}, auth(tenant), auth(landlord)):
        for path in (f"/properties/{home_id}", "/properties"):
            r = await client.get(path, headers=headers)
            assert r.status_code == 200 and "SCI des Essais" not in r.text and '"owner"' not in r.text


async def _get(sm, home_id):
    async with sm() as s:
        return await s.get(Property, home_id)


async def test_the_answer_can_be_changed_and_other_edits_keep_it(client):
    sm = client._sessionmaker
    landlord = await make_user(sm, "landlord")
    home = await make_property(sm, landlord)
    url = f"/properties/{home.id}"
    assert (await client.put(url, json={"owner": SCI}, headers=auth(landlord))).status_code == 200
    assert (await client.put(url, json={"monthly_rent": 600}, headers=auth(landlord))).status_code == 200
    assert await _asked(client, landlord, home.id) == STORED
    mine = {"kind": "personne_physique", "company_name": "left over", "siren": "123456782"}
    assert (await client.put(url, json={"owner": mine}, headers=auth(landlord))).status_code == 200
    assert await _asked(client, landlord, home.id) == {"kind": "personne_physique", "company_name": None, "siren": None}


@pytest.mark.parametrize("owner", [
    {"kind": "sci_familiale"}, {**SCI, "company_name": "  "}, {**SCI, "siren": None}, {**SCI, "siren": "12345678"},
    {**SCI, "siren": "12345678a"}, {**SCI, "company_name": "x" * 201}, {"kind": "manager"},
])
async def test_an_incomplete_answer_is_refused(client, owner):
    sm = client._sessionmaker
    landlord = await make_user(sm, "landlord")
    home = await make_property(sm, landlord)
    r = await client.put(f"/properties/{home.id}", json={"owner": owner}, headers=auth(landlord))
    assert r.status_code == 422, r.text


async def test_the_register_names_the_company_and_says_who_runs_it(client, register):
    sm = client._sessionmaker
    landlord = await make_user(sm, "landlord")
    await _update(sm, User, landlord.id, full_name="Priya Sharma")
    ask = lambda siren="123456782", headers=None: client.get(  # noqa: E731
        f"/home-owners/company/{siren}", headers=auth(landlord) if headers is None else headers)
    r = await ask()
    assert r.json() == {"name": "SCI DES ESSAIS", "active": True, "you_run_it": True}  # and no other director's name
    register["company"]["dirigeants"] = [{"prenoms": "Anil", "nom": "MEHTA", "qualite": "Gérant"}]
    r = await ask()
    assert r.json()["you_run_it"] is False and "MEHTA" not in r.text
    register["company"] = {"valid": False, "error": "SIREN not found in national register"}
    assert (await ask()).status_code == 404
    register["company"] = {"valid": False, "error": "API error: 500"}
    assert (await ask()).status_code == 503
    assert (await ask("12345")).status_code == 422
    assert (await ask(headers={})).status_code == 401


async def _form(client, landlord, **home):
    sm = client._sessionmaker
    await _update(sm, User, landlord.id, identity_verified=True)
    prop = await make_property(sm, landlord)
    await _update(sm, Property, prop.id, furnished=True, **home)
    application = await make_application(sm, await make_user(sm, "tenant"), prop, status="approved")
    r = await client.get("/leases/official/form", params={"application_id": str(application.id)}, headers=auth(landlord))
    assert r.status_code == 200, r.text
    return r.json()["answers"]


async def test_the_lease_starts_from_the_owner_and_assumes_nothing(client):
    sm = client._sessionmaker
    landlord = await make_user(sm, "landlord")
    answers = await _form(client, landlord, owner=STORED)
    assert (answers["landlord_kind"], answers["company_name"]) == ("sci_familiale", "SCI des Essais")
    answers = await _form(client, landlord, owner={"kind": "personne_physique", "company_name": None, "siren": None})
    assert answers["landlord_kind"] == "personne_physique" and "company_name" not in answers
    assert "landlord_kind" not in await _form(client, landlord)


async def test_deleting_the_account_forgets_the_company(client):
    sm = client._sessionmaker
    landlord = await make_user(sm, "landlord")
    home = await make_property(sm, landlord)
    await _update(sm, Property, home.id, owner=STORED)
    export = await client.get("/gdpr/export", headers=auth(landlord))
    assert "SCI des Essais" in export.text
    r = await client.request("DELETE", "/gdpr/delete", headers=auth(landlord))
    assert r.status_code in (200, 204), r.text
    assert (await _get(sm, home.id)).owner is None
