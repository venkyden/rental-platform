"""Edge cases of /stats/landlord/places: a place with no status is still the
landlord's place, and photos stored as plain URLs still count as photos."""

import pytest

from app.models.property import Property
from tests_integration.conftest import auth, make_property, make_user

pytestmark = pytest.mark.asyncio


async def _set(sm, prop, **fields):
    async with sm() as s:
        p = await s.get(Property, prop.id)
        for k, v in fields.items():
            setattr(p, k, v)
        await s.commit()


async def _places(client, landlord):
    r = await client.get("/stats/landlord/places", headers=auth(landlord))
    assert r.status_code == 200, r.text
    return r.json()["places"]


async def test_a_place_without_a_status_is_listed(client):
    sm = client._sessionmaker
    landlord = await make_user(sm, "landlord")
    prop = await make_property(sm, landlord)
    await _set(sm, prop, status=None)
    places = await _places(client, landlord)
    assert [p["id"] for p in places] == [str(prop.id)]
    assert places[0]["status"] == "draft"


async def test_photos_stored_as_urls_count(client):
    sm = client._sessionmaker
    landlord = await make_user(sm, "landlord")
    prop = await make_property(sm, landlord, status="active")
    await _set(sm, prop, photos=["https://cdn.test/a.jpg", "https://cdn.test/b.jpg",
                                 {"url": "https://cdn.test/v.mp4", "media_type": "video"}])
    (place,) = await _places(client, landlord)
    assert place["photo_count"] == 2
    assert place["video_count"] == 1


async def test_deleted_places_stay_hidden(client):
    sm = client._sessionmaker
    landlord = await make_user(sm, "landlord")
    prop = await make_property(sm, landlord)
    await _set(sm, prop, status="deleted")
    assert await _places(client, landlord) == []


async def test_overview_counts_match_the_landlord_home(client):
    from tests_integration.conftest import make_application
    from app.models.application import Application
    sm = client._sessionmaker
    landlord = await make_user(sm, "landlord")
    live = await make_property(sm, landlord, status="active")
    gone = await make_property(sm, landlord, status="active")
    a = await make_application(sm, await make_user(sm, "tenant"), live)
    await make_application(sm, await make_user(sm, "tenant"), gone)
    async with sm() as s:
        (await s.get(Application, a.id)).status = "reviewing"
        await s.commit()
    await _set(sm, gone, status="deleted")

    r = await client.get("/stats/landlord/overview", headers=auth(landlord))
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["total_properties"] == 1
    assert body["pending_applications"] == 1
