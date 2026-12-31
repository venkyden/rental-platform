"""
Where a home is comes from its address, looked up by the server: without a saved
position the listing has no map and no photo can be marked as taken there.
"""

import json
from decimal import Decimal
from io import BytesIO
from types import SimpleNamespace

import pytest
from PIL import Image

from app.models.property import Property
from tests_integration.conftest import auth, make_property, make_user

HOME = {
    "title": "Studio près du canal", "property_type": "studio", "address_line1": "12 rue des Essais",
    "city": "Nantes", "postal_code": "44000", "bedrooms": 0, "size_sqm": 21.5, "monthly_rent": 540,
}

_buffer = BytesIO()
Image.new("RGB", (8, 8)).save(_buffer, "JPEG")
JPEG = _buffer.getvalue()


@pytest.fixture
def geocoder(monkeypatch):
    asked = []

    async def fake(address, city, postal_code, country="France"):
        asked.append(address)
        return {"12 rue des Essais": (47.21, -1.55), "3 quai Neuf": (47.30, -1.60)}.get(address)

    monkeypatch.setattr("app.routers.properties.geocode_address", fake)
    return asked


async def _position(sm, prop_id):
    async with sm() as s:
        row = await s.get(Property, prop_id)
        return row.latitude, row.longitude


@pytest.mark.asyncio
async def test_a_new_listing_gets_the_position_of_its_address(client, sessionmaker_, geocoder):
    landlord = await make_user(sessionmaker_, role="landlord")
    # A position sent by the page is not trusted: photos are checked against it.
    r = await client.post("/properties", json={**HOME, "latitude": 1, "longitude": 2}, headers=auth(landlord))
    assert r.status_code == 201, r.text
    assert await _position(sessionmaker_, r.json()["id"]) == (Decimal("47.21"), Decimal("-1.55"))


@pytest.mark.asyncio
async def test_the_position_follows_the_address(client, sessionmaker_, geocoder):
    landlord = await make_user(sessionmaker_, role="landlord")
    prop_id = (await client.post("/properties", json=HOME, headers=auth(landlord))).json()["id"]
    geocoder.clear()

    same = {"address_line1": HOME["address_line1"], "title": "Studio calme près du canal"}
    assert (await client.put(f"/properties/{prop_id}", json=same, headers=auth(landlord))).status_code == 200
    assert geocoder == []

    await client.put(f"/properties/{prop_id}", json={"address_line1": "3 quai Neuf"}, headers=auth(landlord))
    assert await _position(sessionmaker_, prop_id) == (Decimal("47.3"), Decimal("-1.6"))

    # An address nobody finds must not keep the old home's position.
    await client.put(f"/properties/{prop_id}", json={"address_line1": "nulle part"}, headers=auth(landlord))
    assert await _position(sessionmaker_, prop_id) == (None, None)


@pytest.mark.asyncio
async def test_a_listing_saved_before_positions_existed_gets_one(client, sessionmaker_, geocoder):
    landlord = await make_user(sessionmaker_, role="landlord")
    prop_id = (await client.post("/properties", json=HOME, headers=auth(landlord))).json()["id"]
    async with sessionmaker_() as s:
        row = await s.get(Property, prop_id)
        row.latitude = row.longitude = None
        await s.commit()
    await client.put(f"/properties/{prop_id}", json={"title": "Studio au bord du canal"}, headers=auth(landlord))
    assert await _position(sessionmaker_, prop_id) == (Decimal("47.21"), Decimal("-1.55"))


@pytest.mark.asyncio
async def test_a_mistyped_surface_is_refused(client, sessionmaker_, geocoder):
    landlord = await make_user(sessionmaker_, role="landlord")
    r = await client.post("/properties", json={**HOME, "size_sqm": 3020}, headers=auth(landlord))
    assert r.status_code == 422
    prop = await make_property(sessionmaker_, landlord)
    r = await client.put(f"/properties/{prop.id}", json={"size_sqm": 3020}, headers=auth(landlord))
    assert r.status_code == 422


@pytest.mark.asyncio
async def test_a_photo_taken_at_the_home_says_so_until_the_address_changes(
        client, sessionmaker_, geocoder, monkeypatch):
    from app.services.storage import storage

    async def kept(file_data, filename, content_type, folder):
        return {"url": f"/uploads/{folder}/{filename}", "key": filename}
    monkeypatch.setattr(storage, "upload_file", kept)

    landlord = await make_user(sessionmaker_, role="landlord")
    prop_id = (await client.post("/properties", json=HOME, headers=auth(landlord))).json()["id"]
    code = (await client.post(f"/properties/{prop_id}/media-session", headers=auth(landlord))).json()["verification_code"]

    async def shoot(lat, lon):
        meta = {"media_type": "photo", "latitude": lat, "longitude": lon,
                "gps_accuracy": 10, "captured_at": "2026-12-30T10:00:00", "device_id": "d",
                "watermark_address": "x"}
        r = await client.post("/properties/media/upload", data={"metadata": json.dumps(meta), "verification_code": code},
                              files={"file": ("p.jpg", JPEG, "image/jpeg")})
        assert r.status_code == 200, r.text

    async def marks():
        photos = (await client.get(f"/properties/{prop_id}", headers=auth(landlord))).json()["photos"]
        return [p["gps_verified"] for p in photos]

    await shoot(47.21, -1.55)
    await shoot(48.85, 2.35)
    assert await marks() == [True, False]

    await client.put(f"/properties/{prop_id}", json={"address_line1": "3 quai Neuf"}, headers=auth(landlord))
    assert await marks() == [False, False]
    # The phone link already open checks against the new address.
    await shoot(47.30, -1.60)
    assert await marks() == [False, False, True]


@pytest.mark.asyncio
async def test_the_property_check_does_not_move_to_another_address(client, sessionmaker_, geocoder):
    landlord = await make_user(sessionmaker_, role="landlord")
    prop_id = (await client.post("/properties", json=HOME, headers=auth(landlord))).json()["id"]
    async with sessionmaker_() as s:
        row = await s.get(Property, prop_id)
        row.ownership_verified = True
        row.ownership_data = {"address_match": True, "dpe_class": "C", "storage_key": "old/key.pdf"}
        await s.commit()

    async def change(**fields):
        assert (await client.put(f"/properties/{prop_id}", json=fields, headers=auth(landlord))).status_code == 200
        async with sessionmaker_() as s:
            row = await s.get(Property, prop_id)
            return row.ownership_verified, row.ownership_data

    checked, record = await change(address_line1=" 12 Rue des Essais", title="Studio calme près du canal")
    assert checked is True and record["address_match"] is True
    # The key of an old stored paper is kept: account deletion erases the file by it.
    assert await change(address_line1="3 quai Neuf") == (False, {"storage_key": "old/key.pdf"})
    async with sessionmaker_() as s:
        (await s.get(Property, prop_id)).ownership_verified = True
        await s.commit()
    # Another flat in the same building was not checked either.
    assert (await change(address_line2="Appartement 12"))[0] is False


@pytest.mark.asyncio
@pytest.mark.parametrize("found", [True, False])
async def test_a_late_energy_lookup_does_not_write_on_a_changed_home(client, sessionmaker_, monkeypatch, found):
    from app.services import ademe_dpe
    from app.workers import tasks

    async def lookup(number):
        if not found:
            raise ademe_dpe.DPENotFound("no")
        return SimpleNamespace(dpe_number=number, energy_class="B", valid_until=None,
                               established_date=None, expired=False, address_line="12 rue des Essais")
    monkeypatch.setattr(ademe_dpe, "lookup_dpe", lookup)
    monkeypatch.setattr("app.core.database.AsyncSessionLocal", sessionmaker_)
    monkeypatch.setattr(tasks, "_run_async", lambda job: job())

    landlord = await make_user(sessionmaker_, role="landlord")
    prop = await make_property(sessionmaker_, landlord)

    async def after(record):
        async with sessionmaker_() as s:
            (await s.get(Property, prop.id)).ownership_data = record
            await s.commit()
        await tasks.retry_pending_dpe_task.run(str(prop.id), "2344E0000000A")
        async with sessionmaker_() as s:
            return (await s.get(Property, prop.id)).ownership_data

    assert await after(None) is None  # address changed, or account deleted, since
    other = {"dpe_assurance": "PENDING", "dpe_number": "2344E9999999Z"}
    assert await after(other) == other
    waiting = {"dpe_assurance": "PENDING", "dpe_number": "2344E0000000A"}
    assert (await after(waiting))["dpe_assurance"] == ("HIGH" if found else "UNVERIFIED")


@pytest.mark.asyncio
async def test_what_the_phone_wrote_about_the_place_is_not_stored(client, sessionmaker_, geocoder, monkeypatch):
    from app.services.storage import storage
    stored = []

    async def kept(file_data, filename, content_type, folder):
        stored.append(file_data.read())
        return {"url": f"/uploads/{folder}/{filename}", "key": filename}
    monkeypatch.setattr(storage, "upload_file", kept)
    landlord = await make_user(sessionmaker_, role="landlord")
    prop_id = (await client.post("/properties", json=HOME, headers=auth(landlord))).json()["id"]
    code = (await client.post(f"/properties/{prop_id}/media-session", headers=auth(landlord))).json()["verification_code"]

    exif = Image.Exif()
    exif.get_ifd(0x8825).update({1: "N", 2: (47.0, 12.0, 36.0), 3: "W", 4: (1.0, 33.0, 0.0)})
    photo = BytesIO()
    Image.new("RGB", (400, 300), "white").save(photo, "JPEG", exif=exif)
    assert Image.open(photo).getexif().get_ifd(0x8825)
    video = b"\x00\x00\x00\x0cftypmp42" + b"\x00\x00\x00\x1emdat+47.2100-001.5500/end."
    for name, content, mime in (("p.jpg", photo.getvalue(), "image/jpeg"), ("v.mp4", video, "video/mp4")):
        r = await client.post("/properties/media/upload", data={"metadata": "{}", "verification_code": code},
                              files={"file": (name, content, mime)})
        assert r.status_code == 200, r.text
    assert not Image.open(BytesIO(stored[0])).getexif()
    assert b"+00.0000-000.0000/" in stored[1] and b"47.21" not in stored[1]

    broken = await client.post("/properties/media/upload", data={"metadata": "{}", "verification_code": code},
                               files={"file": ("p.jpg", b"\xff\xd8\xff" + b"\x00" * 40, "image/jpeg")})
    assert (broken.status_code, broken.json()["detail"]) == (400, "unreadable_media")
