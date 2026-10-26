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
