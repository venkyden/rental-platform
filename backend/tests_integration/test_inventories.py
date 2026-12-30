"""Filling in a move-in inventory, on a real database. Signing it: test_inventory_signing.py."""
import asyncio
import hashlib
import io
import uuid

import fitz
import pytest
from PIL import Image
from sqlalchemy import func, select

from app.core.timeutils import utcnow
from app.models.inventory import Inventory, InventoryItem
from app.models.property import Property
from app.models.visits_and_leases import Lease
from tests_integration.conftest import auth, make_user
from tests_integration.test_lease_file import _lease, files  # noqa: F401 (fixture)

TODAY = utcnow().date().isoformat()


@pytest.fixture
def codes(monkeypatch):
    sent = {}

    async def send(email, code, name, document):
        sent[email] = (code, document)
        return True

    monkeypatch.setattr("app.services.email.email_service.send_esign_code", send)
    return sent


async def _signed_lease(client, status="signed", **home):
    landlord, tenant, lease_id = await _lease(client)
    async with client._sessionmaker() as s:
        lease = await s.get(Lease, lease_id)
        lease.status = status
        for name, value in home.items():
            setattr(await s.get(Property, lease.property_id), name, value)
        await s.commit()
    return landlord, tenant, lease_id


async def _start(client, user, lease_id, kind="move_in"):
    r = await client.post("/inventory/", headers=auth(user), json={"lease_id": str(lease_id), "type": kind})
    assert r.status_code == 201, r.text
    return r.json()["id"]


async def _read(client, user, key):
    r = await client.get(f"/inventory/{key}", headers=auth(user))
    assert r.status_code == 200, r.text
    return r.json()


def _filled(report, condition="good", **details):
    fields = ("id", "room", "name", "condition", "quantity", "notes")
    return {"version": report["version"],
            "details": {**report["details"], "visit_date": TODAY, "landlord_address": "3 quai de la Fosse, 44000 Nantes",
                        "meters": [{"kind": "cold_water", "number": "A1", "reading": "123 m³"}],
                        "keys": [{"what": "Porte d'entrée", "count": 2}], **details},
            "items": [{**{f: item[f] for f in fields}, "condition": condition} for item in report["items"]]}


async def _save(client, user, key, body):
    return await client.put(f"/inventory/{key}", headers=auth(user), json=body)


async def _fill(client, user, key, **more):
    r = await _save(client, user, key, _filled(await _read(client, user, key), **more))
    assert r.status_code == 200, r.text


def _photo():
    exif = Image.Exif()
    exif[0x010E] = "secret-place"
    out = io.BytesIO()
    Image.new("RGB", (3000, 2000), "red").save(out, "JPEG", exif=exif)
    return out.getvalue()


async def _add_photo(client, user, key, item_id, content=None):
    return await client.post(f"/inventory/{key}/items/{item_id}/photos", headers=auth(user),
                             files={"file": ("p.jpg", content or _photo(), "image/jpeg")})


async def _sign(client, user, key, codes):
    pdf = (await client.get(f"/inventory/{key}/document.pdf", headers=auth(user))).content
    read = {"document_hash": hashlib.sha256(pdf).hexdigest()}
    r = await client.post(f"/inventory/{key}/sign-code", headers=auth(user), json=read)
    assert r.status_code == 200, r.text
    return await client.post(f"/inventory/{key}/sign", headers=auth(user),
                             json={**read, "code": codes[user.email][0], "consent": True})


async def _finished(client, user, key):
    r = await client.post(f"/inventory/{key}/finish", headers=auth(user))
    assert r.status_code == 200, r.text
    return r.json()


async def _completed(client, landlord, tenant, lease_id, codes, kind="move_in", **more):
    key = await _start(client, landlord, lease_id, kind)
    await _fill(client, tenant, key, **more)
    await _finished(client, tenant, key)
    for user in (tenant, landlord):
        r = await _sign(client, user, key, codes)
        assert r.status_code == 200, r.text
    return key, r.json()


def _text(content):
    with fitz.open(stream=content, filetype="pdf") as doc:
        return " ".join(" ".join(page.get_text().split()) for page in doc)


async def _pdf_text(client, user, key):
    return _text((await client.get(f"/inventory/{key}/document.pdf", headers=auth(user))).content)


async def test_it_starts_from_the_home_and_only_once(client):
    landlord, tenant, lease_id = await _signed_lease(client, furnished=True, walkthrough_answers={
        "kitchen": {"oven": {"state": "absent"}, "dishwasher": {"state": "working"}}})
    first, second = await asyncio.gather(_start(client, landlord, lease_id), _start(client, tenant, lease_id))
    assert first == second
    report = await _read(client, tenant, first)
    lines = {(item["room"], item["name"]) for item in report["items"]}
    assert {("kitchen", "floor"), ("kitchen", "dishwasher"), ("bedroom:1", "bed_bedding"), ("toilet", "wc")} <= lines
    assert ("kitchen", "oven") not in lines and ("living", "sofa") not in lines
    assert report["words"]["bedroom:1"] == {"fr": "Chambre 2", "en": "Bedroom 2"}
    assert report["your_party"] == "tenant" and report["address"] == "1 rue de Test, 44000 Nantes"


async def test_no_inventory_before_the_lease_is_signed_or_for_strangers(client):
    landlord, _, lease_id = await _signed_lease(client, status="awaiting_signatures")
    body = {"lease_id": str(lease_id), "type": "move_in"}
    r = await client.post("/inventory/", headers=auth(landlord), json=body)
    assert (r.status_code, r.json()["detail"]) == (409, "inventory_lease_not_signed")
    stranger = await make_user(client._sessionmaker, "landlord")
    assert (await client.post("/inventory/", headers=auth(stranger), json=body)).status_code == 404
    assert (await client.get(f"/inventory/lease/{lease_id}", headers=auth(stranger))).status_code == 404


async def test_a_stranger_reaches_nothing(client, files, codes):  # noqa: F811
    landlord, tenant, lease_id = await _signed_lease(client)
    key = await _start(client, landlord, lease_id)
    item = (await _read(client, landlord, key))["items"][0]["id"]
    photo = (await _add_photo(client, landlord, key, item)).json()["id"]
    stranger = auth(await make_user(client._sessionmaker, "tenant"))
    for method, path, body in (
            ("GET", "", None), ("GET", f"/photos/{photo}", None), ("DELETE", f"/photos/{photo}", None),
            ("GET", "/document.pdf", None), ("POST", "/finish", None), ("POST", "/reopen", None),
            ("POST", "/sign-code", {"document_hash": "x"}),
            ("POST", "/sign", {"document_hash": "x", "code": "1", "consent": True}),
            ("POST", "/additions", {"text": "abcdef"}), ("POST", "/additions/x/answer", {"accepted": True})):
        r = await client.request(method, f"/inventory/{key}{path}", headers=stranger, json=body)
        assert r.status_code == 404, (method, path, r.text)
    assert len(files) == 1


async def test_a_late_save_does_not_overwrite_the_other_person(client):
    landlord, tenant, lease_id = await _signed_lease(client)
    key = await _start(client, landlord, lease_id)
    report = await _read(client, landlord, key)
    assert (await _save(client, tenant, key, _filled(report, "fair"))).status_code == 200
    r = await _save(client, landlord, key, _filled(report, "new"))
    assert (r.status_code, r.json()["detail"]) == (409, "inventory_changed")
    assert {i["condition"] for i in (await _read(client, landlord, key))["items"]} == {"fair"}


async def test_photos_stay_private_small_and_follow_their_line(client, files):  # noqa: F811
    landlord, tenant, lease_id = await _signed_lease(client)
    key = await _start(client, landlord, lease_id)
    report = await _read(client, landlord, key)
    item = report["items"][0]
    r = await _add_photo(client, tenant, key, item["id"])
    assert r.status_code == 201, r.text
    [kept] = files.values()
    assert max(Image.open(io.BytesIO(kept)).size) == 1280 and b"secret-place" not in kept
    seen = await client.get(f"/inventory/{key}/photos/{r.json()['id']}", headers=auth(landlord))
    assert seen.content == kept and seen.headers["content-type"] == "image/jpeg"
    r = await _add_photo(client, tenant, key, item["id"], b"not a photo")
    assert (r.status_code, r.json()["detail"]) == (400, "unreadable_photo")

    body = _filled(report)
    assert (await _save(client, landlord, key, body)).status_code == 200
    assert (await _read(client, landlord, key))["items"][0]["photos"], "saving the form must keep the photos"
    body = {**body, "version": body["version"] + 1, "items": body["items"][1:]}
    assert (await _save(client, landlord, key, body)).status_code == 200
    assert files == {}, "a photo goes with its line"


async def test_it_says_what_is_missing(client):
    landlord, _, lease_id = await _signed_lease(client)
    key = await _start(client, landlord, lease_id)
    r = await client.post(f"/inventory/{key}/finish", headers=auth(landlord))
    assert r.status_code == 422
    assert set(r.json()["detail"]["problems"]) == {"visit_date", "landlord_address", "meters", "keys", "conditions"}


async def test_another_reports_line_cannot_be_taken(client):
    landlord, _, lease_id = await _signed_lease(client)
    other_landlord, _, other_lease = await _signed_lease(client)
    key, other = await _start(client, landlord, lease_id), await _start(client, other_landlord, other_lease)
    taken = (await _read(client, other_landlord, other))["items"][0]["id"]
    body = _filled(await _read(client, landlord, key))
    body["items"][0]["id"] = taken
    assert (await _save(client, landlord, key, body)).status_code == 409
    async with client._sessionmaker() as s:
        assert str((await s.get(InventoryItem, uuid.UUID(taken))).inventory_id) == other
        assert await s.scalar(select(func.count()).select_from(Inventory)) == 2
