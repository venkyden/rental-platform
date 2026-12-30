"""An agency adds many homes from a file: drafts only, all of them or none."""

import pytest
from sqlalchemy import func, select

from app.models.agency import Agency
from app.models.property import Property
from app.services.listing_file import model_file
from tests.test_listing_file import file
from tests_integration.conftest import auth, make_user
from tests_integration.test_agencies import DETAILS, _agent, _set, outside  # noqa: F401

pytestmark = pytest.mark.asyncio
SECOND = {"titre": "Deux pièces lumineux", "adresse": "14 rue des Essais"}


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
    assert (r.status_code, r.json()) == (201, {"added": 2}), r.text
    homes = await _homes(sessionmaker_)
    assert [(h.landlord_id, h.status, h.by_agency, float(h.agency_fee)) for h in homes] == [(agent.id, "draft", True, 200)] * 2
    assert looked_up == []  # the free address service forbids bulk use

    url = f"/properties/{homes[0].id}"
    assert (await client.post(f"{url}/publish", headers=auth(agent), json={})).status_code == 400  # no photos yet
    assert (await client.post(f"{url}/media-session", headers=auth(agent))).status_code in (200, 201)
    assert len(looked_up) >= 1 and float((await _homes(sessionmaker_))[0].latitude) == 47.2


async def test_one_wrong_line_adds_nothing_and_a_file_sent_twice_adds_nothing_more(client, sessionmaker_):
    agent = await _approved(client, sessionmaker_)
    r = await _send(client, agent, file({}, {**SECOND, "ville": ""}))
    assert (r.status_code, r.json()["detail"]) == (422, {"code": "lines", "problems": [{"line": 3, "column": "ville", "problem": "missing"}]})
    assert await _homes(sessionmaker_) == []

    assert (await _send(client, agent, file({}, SECOND))).status_code == 201
    r = await _send(client, agent, file({"titre": "STUDIO meublé  près du tram"}))
    assert r.json()["detail"]["problems"] == [{"line": 2, "column": "titre", "problem": "duplicate"}]
    r = await _send(client, agent, file({"titre": "Encore un studio"}, {"titre": "Encore un studio"}))
    assert [p["line"] for p in r.json()["detail"]["problems"]] == [3]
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
