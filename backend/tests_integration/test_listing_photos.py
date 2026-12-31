"""The owner can take a photo off a listing and choose which one comes first."""

import pytest
from sqlalchemy import select

from app.models.property import Property, PropertyMedia
from app.models.user import User
from app.routers.properties import _rooms_for_capture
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


async def _change(sm, model, row_id, **values):
    async with sm() as s:
        row = await s.get(model, row_id)
        for name, value in values.items():
            setattr(row, name, value)
        await s.commit()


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
async def test_a_photo_of_an_occupied_room_can_always_go(client, sessionmaker_, erased):
    landlord, prop_id, urls = await _listing(sessionmaker_, status="active", rooms=(0, 1))
    await _change(sessionmaker_, Property, prop_id, room_details=ROOMS)
    r = await client.delete(f"/properties/{prop_id}/photos", params={"url": urls[1]}, headers=auth(landlord))
    assert r.status_code == 200, r.text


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
    await _change(sessionmaker_, Property, prop_id, dpe_rating="G", size_sqm=30)
    await _change(sessionmaker_, User, landlord.id, identity_verified=True)
    r = await client.post(f"/properties/{prop_id}/publish", json={"acknowledge_dpe_warning": True},
                          headers=auth(landlord))
    assert (r.status_code, r.json()["detail"]["code"]) == (409, "dpe_class_not_rentable")


@pytest.mark.asyncio
async def test_a_published_home_cannot_become_class_g(client, sessionmaker_):
    landlord, prop_id, _ = await _listing(sessionmaker_, status="active")
    r = await client.put(f"/properties/{prop_id}", json={"dpe_rating": "G"}, headers=auth(landlord))
    assert (r.status_code, r.json()["detail"]["code"]) == (409, "dpe_class_not_rentable")


ROOMS = [{"label": "Chambre 1", "status": "available"}, {"label": "Chambre 2", "status": "occupied"}]


@pytest.mark.asyncio
async def test_publishing_asks_for_an_id_check_and_photos_of_the_free_rooms_only(client, sessionmaker_):
    landlord, prop_id, _ = await _listing(sessionmaker_)
    await _change(sessionmaker_, Property, prop_id, is_colocation=True, furnished=True, size_sqm=60, dpe_rating="C",
                  room_details=ROOMS)

    async def publish():
        return await client.post(f"/properties/{prop_id}/publish", json={}, headers=auth(landlord))

    r = await publish()
    assert (r.status_code, r.json()["detail"]) == (422, "landlord_identity_required")
    await _change(sessionmaker_, User, landlord.id, identity_verified=True)
    # Chambre 2 has no photo, but someone lives there.
    r = await publish()
    assert r.status_code == 200, r.text

    r = await client.patch(f"/properties/{prop_id}/rooms/0/status", json={"status": "occupied"}, headers=auth(landlord))
    assert r.status_code == 200, r.text
    async with sessionmaker_() as s:
        assert (await s.get(Property, prop_id)).status == "archived"
    r = await publish()
    assert (r.status_code, r.json()["detail"]) == (422, "no_room_free")
    await client.patch(f"/properties/{prop_id}/rooms/0/status", json={"status": "available"}, headers=auth(landlord))
    assert (await publish()).status_code == 200


@pytest.mark.asyncio
@pytest.mark.parametrize("taken, after", [(1, "active"), (2, "archived")])
async def test_an_edit_pauses_a_shared_home_once_it_is_full(client, sessionmaker_, taken, after):
    landlord, prop_id, _ = await _listing(sessionmaker_, status="active")
    await _change(sessionmaker_, Property, prop_id, is_colocation=True, dpe_rating="C")
    rooms = [{**room, "status": "occupied" if i < taken else "available"} for i, room in enumerate(ROOMS)]
    r = await client.put(f"/properties/{prop_id}", json={"room_details": rooms}, headers=auth(landlord))
    assert (r.status_code, r.json()["status"]) == (200, after), r.text


def test_the_phone_only_asks_for_rooms_to_let():
    assert [room["index"] for room in _rooms_for_capture(ROOMS[::-1])] == [1]


@pytest.mark.asyncio
@pytest.mark.parametrize("change, after", [({"full_name": "Someone Else"}, "archived"), ({"bio": "Je loue un studio au calme, près du canal, à Nantes."}, "active")])
async def test_an_unchecked_new_name_takes_listings_offline(client, sessionmaker_, change, after):
    # Not checked any more: they sent a new ID, which frees the name until it is read.
    landlord, prop_id, _ = await _listing(sessionmaker_, status="active")
    _, other_id, _ = await _listing(sessionmaker_, status="active")
    r = await client.patch("/auth/me", json=change, headers=auth(landlord))
    assert r.status_code == 200, r.text
    async with sessionmaker_() as s:
        assert (await s.get(Property, prop_id)).status == after
        assert (await s.get(Property, other_id)).status == "active"
