"""The owner can take a photo off a listing and choose which one comes first."""

import pytest
from sqlalchemy import select

from app.models.property import Property, PropertyMedia
from app.services.storage import storage
from tests_integration.conftest import auth, make_property, make_user


@pytest.fixture
def erased(monkeypatch):
    keys = []

    async def delete_file(key):
        keys.append(key)
        return True
    monkeypatch.setattr(storage, "delete_file", delete_file)
    return keys


async def _listing(sm, status="draft", rooms=(0, 0, None)):
    landlord = await make_user(sm, role="landlord")
    prop = await make_property(sm, landlord, status=status)
    urls = [f"https://cdn.example/properties/{prop.id}/2026/12/30/p{i}.jpg" for i in range(len(rooms))]
    async with sm() as s:
        row = await s.get(Property, prop.id)
        row.property_type, row.country = "apartment", "France"
        row.room_details = [{"label": "Chambre 1"}]
        row.photos = [{"url": u, "order": i, "room_index": r} for i, (u, r) in enumerate(zip(urls, rooms))]
        for u, r in zip(urls, rooms):
            s.add(PropertyMedia(property_id=prop.id, file_url=u, media_type="photo", room_index=r))
        await s.commit()
    return landlord, prop.id, urls


async def _shown(client, landlord, prop_id):
    photos = (await client.get(f"/properties/{prop_id}", headers=auth(landlord))).json()["photos"]
    return [p["url"] for p in photos]


@pytest.mark.asyncio
async def test_a_removed_photo_is_gone_everywhere(client, sessionmaker_, erased):
    landlord, prop_id, urls = await _listing(sessionmaker_)
    r = await client.delete(f"/properties/{prop_id}/photos", params={"url": urls[1]}, headers=auth(landlord))
    assert r.status_code == 200, r.text
    assert [p["url"] for p in r.json()["photos"]] == [urls[0], urls[2]]
    assert await _shown(client, landlord, prop_id) == [urls[0], urls[2]]
    assert erased == [f"properties/{prop_id}/2026/12/30/p1.jpg"]
    async with sessionmaker_() as s:
        assert urls[1] not in (await s.scalars(select(PropertyMedia.file_url))).all()
    again = await client.delete(f"/properties/{prop_id}/photos", params={"url": urls[1]}, headers=auth(landlord))
    assert again.status_code == 404


@pytest.mark.asyncio
async def test_the_chosen_order_is_kept(client, sessionmaker_):
    landlord, prop_id, urls = await _listing(sessionmaker_)
    # A photo the page didn't know about yet (just sent from the phone) goes last.
    r = await client.put(f"/properties/{prop_id}/photos", json={"order": [urls[2], urls[0], "https://x/other.jpg"]},
                         headers=auth(landlord))
    assert r.status_code == 200, r.text
    assert await _shown(client, landlord, prop_id) == [urls[2], urls[0], urls[1]]


@pytest.mark.asyncio
async def test_a_published_listing_keeps_a_photo_of_each_room(client, sessionmaker_, erased):
    landlord, prop_id, urls = await _listing(sessionmaker_, status="active", rooms=(0, None))
    r = await client.delete(f"/properties/{prop_id}/photos", params={"url": urls[0]}, headers=auth(landlord))
    assert (r.status_code, r.json()["detail"]) == (409, "last_photo_of_published_listing")
    assert erased == []
    r = await client.delete(f"/properties/{prop_id}/photos", params={"url": urls[1]}, headers=auth(landlord))
    assert r.status_code == 200


@pytest.mark.asyncio
async def test_only_the_owner_touches_the_photos(client, sessionmaker_, erased):
    _, prop_id, urls = await _listing(sessionmaker_)
    other = await make_user(sessionmaker_, role="landlord")
    assert (await client.delete(f"/properties/{prop_id}/photos", params={"url": urls[0]},
                                headers=auth(other))).status_code == 403
    assert (await client.put(f"/properties/{prop_id}/photos", json={"order": []},
                             headers=auth(other))).status_code == 403
    assert (await client.delete(f"/properties/{prop_id}/photos", params={"url": urls[0]})).status_code == 401
    assert erased == []


@pytest.mark.asyncio
async def test_a_class_g_home_is_not_published(client, sessionmaker_):
    landlord, prop_id, _ = await _listing(sessionmaker_)
    async with sessionmaker_() as s:
        row = await s.get(Property, prop_id)
        row.dpe_rating, row.size_sqm = "G", 30
        await s.commit()
    r = await client.post(f"/properties/{prop_id}/publish", json={"acknowledge_dpe_warning": True},
                          headers=auth(landlord))
    assert (r.status_code, r.json()["detail"]["code"]) == (409, "dpe_class_not_rentable")


@pytest.mark.asyncio
async def test_a_published_home_cannot_become_class_g(client, sessionmaker_):
    landlord, prop_id, _ = await _listing(sessionmaker_, status="active")
    r = await client.put(f"/properties/{prop_id}", json={"dpe_rating": "G"}, headers=auth(landlord))
    assert (r.status_code, r.json()["detail"]["code"]) == (409, "dpe_class_not_rentable")
