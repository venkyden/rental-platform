"""An agency adds or updates many homes from a file: new ones are drafts, all of them or none."""

import pytest
from sqlalchemy import func, select

from app.models.agency import Agency
from app.models.property import Property
from app.services.listing_file import model_file
from tests.test_listing_file import file
from tests_integration.conftest import auth, make_user
from tests_integration.test_agencies import DETAILS, _agent, _set, outside  # noqa: F401

pytestmark = pytest.mark.asyncio
SECOND = {"reference": "A-103", "titre": "Deux pièces lumineux", "adresse": "14 rue des Essais"}


async def _approved(client, sm):
    agent = await _agent(client, sm)
    await client.put("/agencies/mine", json=DETAILS, headers=auth(agent))
    async with sm() as s:
        (await s.scalar(select(Agency).where(Agency.user_id == agent.id))).status = "approved"
        await s.commit()
    return agent


async def _send(client, user, content):
    return await client.post("/agencies/homes", headers=auth(user), files={"file": ("logements.csv", content, "text/csv")})


async def _homes(sm):
    async with sm() as s:
        return list(await s.scalars(select(Property).order_by(Property.address_line1)))


async def test_the_model_then_drafts_that_still_need_every_publishing_check(client, sessionmaker_, monkeypatch):
    looked_up = []

    async def geocode(*address):
        looked_up.append(address)
        return 47.2, -1.55
    monkeypatch.setattr("app.routers.properties.geocode_address", geocode)
    agent = await _approved(client, sessionmaker_)
    r = await client.get("/agencies/homes/model", headers=auth(agent))
    assert (r.status_code, r.content) == (200, model_file())

    r = await _send(client, agent, file({}, SECOND))
    assert (r.status_code, r.json()) == (200, {"added": 2, "updated": 0}), r.text
    homes = await _homes(sessionmaker_)
    assert [(h.landlord_id, h.status, h.by_agency, float(h.agency_fee)) for h in homes] == [(agent.id, "draft", True, 200)] * 2
    assert looked_up == []  # the free address service forbids bulk use

    url = f"/properties/{homes[0].id}"
    assert (await client.post(f"{url}/publish", headers=auth(agent), json={})).status_code == 400  # no photos yet
    assert (await client.post(f"{url}/media-session", headers=auth(agent))).status_code in (200, 201)
    assert len(looked_up) >= 1 and float((await _homes(sessionmaker_))[0].latitude) == 47.2


async def test_one_wrong_line_adds_nothing_and_a_home_is_not_added_twice(client, sessionmaker_):
    agent = await _approved(client, sessionmaker_)
    r = await _send(client, agent, file({}, {**SECOND, "ville": ""}))
    assert (r.status_code, r.json()["detail"]) == (422, {"code": "lines", "problems": [{"line": 3, "column": "ville", "problem": "missing"}]})
    assert await _homes(sessionmaker_) == []

    assert (await _send(client, agent, file({}, SECOND))).status_code == 200
    r = await _send(client, agent, file({"reference": "B-1", "titre": "STUDIO meublé  près du tram"}))
    assert r.json()["detail"]["problems"] == [{"line": 2, "column": "reference", "problem": "duplicate"}]
    r = await _send(client, agent, file({"reference": "B-1", "titre": "Encore un studio"}, {"reference": "b-1 ", "titre": "Un autre studio"}))
    assert r.json()["detail"]["problems"] == [{"line": 3, "column": "reference", "problem": "reference_twice"}]
    assert len(await _homes(sessionmaker_)) == 2


async def test_only_an_approved_agency(client, sessionmaker_):
    sm = sessionmaker_
    waiting, landlord = await _agent(client, sm), await make_user(sm, "landlord")
    await client.put("/agencies/mine", json=DETAILS, headers=auth(waiting))
    r = await _send(client, waiting, model_file())
    assert (r.status_code, r.json()["detail"]) == (403, {"code": "agency_not_approved"})
    assert (await _send(client, landlord, model_file())).status_code == 403
    assert (await client.get("/agencies/homes/model", headers=auth(landlord))).status_code == 403
    assert (await client.post("/agencies/homes", files={"file": ("a.csv", b"x", "text/csv")})).status_code == 401
    async with sm() as s:
        assert await s.scalar(select(func.count()).select_from(Property)) == 0


async def test_a_file_too_heavy_is_refused(client, sessionmaker_):
    agent = await _approved(client, sessionmaker_)
    r = await _send(client, agent, b"x" * (2 * 1024 * 1024 + 1))
    assert (r.status_code, r.json()["detail"]["code"]) == (413, "too_heavy")


async def _change(sm, **changes):
    async with sm() as s:
        home = await s.scalar(select(Property).order_by(Property.address_line1).limit(1))
        for name, value in changes.items():
            setattr(home, name, value)
        await s.commit()
        return home.id


async def test_a_known_reference_updates_its_home_and_leaves_the_rest_alone(client, sessionmaker_):
    agent = await _approved(client, sessionmaker_)
    await _send(client, agent, file({}, SECOND))
    home_id = await _change(sessionmaker_, status="active", amenities=["balcony"], charges_included=True)
    r = await _send(client, agent, file({"reference": "a-102", "loyer_hors_charges": "530", "depot_de_garantie": "1060", "description": ""}))
    assert (r.status_code, r.json()) == (200, {"added": 0, "updated": 1}), r.text
    first, second = await _homes(sessionmaker_)
    assert (first.id, first.status, float(first.monthly_rent), first.charges_included) == (home_id, "active", 530, False)
    assert (first.description, first.amenities) == ("Studio au calme, refait en 2024.", ["balcony"])  # empty cell, no column
    assert (second.status, float(second.monthly_rent)) == ("draft", 540)  # not in the file
    r = await _send(client, agent, file({"reference": "a-102", "loyer_hors_charges": "530", "depot_de_garantie": "1060"}, {**SECOND, "reference": "A-104", "titre": "Studio sous les toits"}))
    assert r.json() == {"added": 1, "updated": 0}


@pytest.mark.parametrize("changes,problem", [
    ({"adresse": "99 rue des Essais"}, "address_changed"),
    ({"surface_m2": "8"}, "online_refused"),
    ({"loyer_hors_charges": "530"}, "online_refused"),  # the deposit would be over two months of rent
    ({"zone": "", "honoraires_locataire": "", "honoraires_etat_des_lieux": "", "surface_m2": "10"}, "agency_fees_over_cap"),
])
async def test_what_an_update_may_not_do_changes_nothing(client, sessionmaker_, changes, problem):
    agent = await _approved(client, sessionmaker_)
    await _send(client, agent, file({}))
    await _change(sessionmaker_, status="active", agency_fee=80, agency_inventory_fee=20)
    changes = {"honoraires_locataire": "80", "honoraires_etat_des_lieux": "20", "titre": "Nouveau titre", **changes}
    if problem == "agency_fees_over_cap":
        await _change(sessionmaker_, agency_fee=200)
    r = await _send(client, agent, file({"reference": "C-1", "titre": "Un autre studio", "adresse": "20 rue des Essais"}, changes))
    assert r.json()["detail"]["problems"] == [{"line": 3, "column": "reference", "problem": problem}]
    [home] = await _homes(sessionmaker_)
    assert (home.title, float(home.size_sqm)) == ("Studio meublé près du tram", 20.5)


async def test_a_home_typed_by_hand_takes_the_reference_and_another_agency_s_is_out_of_reach(client, sessionmaker_):
    agent, other = await _approved(client, sessionmaker_), await _approved(client, sessionmaker_)
    await _send(client, agent, file({}))
    await _change(sessionmaker_, agency_reference=None)
    assert (await _send(client, agent, file({"charges": "45"}))).json() == {"added": 0, "updated": 1}
    assert (await _homes(sessionmaker_))[0].agency_reference == "A-102"
    assert (await _send(client, other, file({"charges": "99"}))).json() == {"added": 1, "updated": 0}
    assert sorted(float(h.charges) for h in await _homes(sessionmaker_)) == [45, 99]


    async with sessionmaker_() as s:
        (await s.scalar(select(Property).where(Property.landlord_id == agent.id))).status = "deleted"
        await s.commit()
    assert (await _send(client, agent, file({}))).json() == {"added": 1, "updated": 0}  # its reference is free again
