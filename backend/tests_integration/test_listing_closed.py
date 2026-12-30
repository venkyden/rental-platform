"""A home that is let or deleted stops taking applications, and nobody waits for an
answer that will never come."""
import asyncio
from datetime import date

import pytest
from sqlalchemy import select

from app.models.application import Application
from app.models.notification import Notification
from app.models.property import Property, PropertyMedia
from app.models.visits_and_leases import Lease
from app.services.storage import storage
from tests_integration.conftest import auth, make_application, make_property, make_user
from tests_integration.test_lease_file import (FIRST, _ask_code, _lease, _sign, _upload, codes, files)  # noqa: F401


async def _get(client, model, id_):
    async with client._sessionmaker() as s:
        return await s.get(model, id_)


async def _told(client, user):
    async with client._sessionmaker() as s:
        rows = await s.execute(select(Notification.message).where(Notification.user_id == user.id))
        return [m for m in rows.scalars() if "n'est plus disponible" in m]


async def _signed(client, codes, **listing):  # noqa: F811
    """A lease signed by both, on a published home with one other applicant."""
    landlord, tenant, lease_id = await _lease(client)
    sm = client._sessionmaker
    async with sm() as s:
        lease = await s.get(Lease, lease_id)
        prop = await s.get(Property, lease.property_id)
        prop.status, prop.property_type = "active", "apartment"
        for name, value in listing.items():
            setattr(prop, name, value)
        await s.commit()
    chosen = await make_application(sm, tenant, prop, status="lease_created")
    other = await make_user(sm, "tenant")
    waiting = await make_application(sm, other, prop)
    await _upload(client, landlord, lease_id, FIRST)
    for user in (landlord, tenant):
        await _ask_code(client, user, lease_id)
        assert (await _sign(client, user, lease_id, codes)).status_code == 200
    return landlord, tenant, prop.id, chosen.id, other, waiting.id


async def test_signing_takes_the_home_offline_and_tells_the_others(client, files, codes):  # noqa: F811
    landlord, tenant, prop_id, chosen, other, waiting = await _signed(client, codes)
    assert (await _get(client, Property, prop_id)).status == "rented"
    assert (await _get(client, Application, waiting)).status == "closed"
    assert (await _get(client, Application, chosen)).status == "lease_created"
    assert len(await _told(client, other)) == 1
    assert await _told(client, tenant) == []
    # The tenant who signed can still open the page of their home; the other can't.
    assert (await client.get(f"/properties/{prop_id}", headers=auth(tenant))).status_code == 200
    assert (await client.get(f"/properties/{prop_id}", headers=auth(other))).status_code == 403
    r = await client.patch(f"/applications/{waiting}", headers=auth(landlord), json={"status": "approved"})
    assert r.status_code == 409


async def test_a_shared_home_stays_online_for_its_other_rooms(client, files, codes):  # noqa: F811
    _, _, prop_id, _, other, waiting = await _signed(client, codes, is_colocation=True)
    assert (await _get(client, Property, prop_id)).status == "active"
    assert (await _get(client, Application, waiting)).status == "pending"
    assert await _told(client, other) == []


@pytest.fixture
def erased(monkeypatch):
    prefixes = []

    async def erase(prefix):
        prefixes.append(prefix)
        return 1

    monkeypatch.setattr(storage, "delete_files_by_prefix", erase)
    return prefixes


async def _listing(client):
    sm = client._sessionmaker
    landlord = await make_user(sm, "landlord")
    prop = await make_property(sm, landlord, status="active")
    async with sm() as s:
        s.add(PropertyMedia(property_id=prop.id, media_type="photo", file_url="https://cdn.example/p.jpg"))
        (await s.get(Property, prop.id)).property_type = "apartment"
        (await s.get(Property, prop.id)).photos = [{"url": "https://cdn.example/p.jpg"}]
        await s.commit()
    applicants = [await make_user(sm, "tenant") for _ in range(3)]
    apps = [await make_application(sm, a, prop, status=st)
            for a, st in zip(applicants, ("pending", "approved", "withdrawn"))]
    return landlord, prop.id, applicants, [a.id for a in apps]


@pytest.mark.parametrize("route", ["listing", "account"])
async def test_deleting_closes_applications_and_erases_photos(client, erased, route):
    landlord, prop_id, applicants, apps = await _listing(client)
    path = f"/properties/{prop_id}" if route == "listing" else "/gdpr/delete"
    r = await client.delete(path, headers=auth(landlord))
    assert r.status_code in (200, 204), r.text
    assert [(await _get(client, Application, a)).status for a in apps] == ["closed", "closed", "withdrawn"]
    assert [len(await _told(client, a)) for a in applicants] == [1, 1, 0]
    assert f"properties/{prop_id}" in erased
    assert not (await _get(client, Property, prop_id)).photos
    async with client._sessionmaker() as s:
        assert (await s.execute(select(PropertyMedia).where(PropertyMedia.property_id == prop_id))).first() is None


async def test_a_deleted_listing_cannot_come_back(client, erased):
    landlord, prop_id, _, _ = await _listing(client)
    await client.delete(f"/properties/{prop_id}", headers=auth(landlord))
    for action in ("archive", "unarchive"):
        assert (await client.put(f"/properties/{prop_id}/{action}", headers=auth(landlord))).status_code == 404
    assert (await client.post(f"/properties/{prop_id}/publish", headers=auth(landlord))).status_code == 404


async def test_applying_while_the_listing_is_deleted_leaves_nothing_open(client, erased):
    landlord, prop_id, _, _ = await _listing(client)
    late = [await make_user(client._sessionmaker, "tenant") for _ in range(5)]
    await asyncio.gather(
        client.delete(f"/properties/{prop_id}", headers=auth(landlord)),
        *(client.post("/applications", headers=auth(u), json={"property_id": str(prop_id)}) for u in late))
    async with client._sessionmaker() as s:
        rows = await s.execute(select(Application.status).where(Application.property_id == prop_id))
        assert not {"pending", "reviewing", "approved"} & set(rows.scalars())
