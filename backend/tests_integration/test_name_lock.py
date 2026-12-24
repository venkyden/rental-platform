"""A result earned under one name must never end up on an account with another."""
from unittest.mock import AsyncMock, patch

import pytest

from app.models.user import User
from tests_integration.conftest import auth, make_user

pytestmark = pytest.mark.asyncio


async def _set(sm, user, **fields):
    async with sm() as s:
        u = await s.get(User, user.id)
        for k, v in fields.items():
            setattr(u, k, v)
        await s.commit()


async def _get(sm, user):
    async with sm() as s:
        return await s.get(User, user.id)


async def _rename(client, user, name="Vikas Mehta", **more):
    return await client.patch("/auth/me", json={"full_name": name, **more}, headers=auth(user))


async def test_the_name_cannot_change_while_a_paper_is_being_read(client):
    sm = client._sessionmaker
    user = await make_user(sm, "tenant")
    await _set(sm, user, full_name="Arjun Mehta")
    during = []

    async def slow_reader(**_):
        during.append((await _rename(client, user)).status_code)
        during.append((await _rename(client, user, "Arjun Mehta", bio="Master student in Nantes, quiet and tidy, here for two years.")).status_code)
        return {"verified": True, "status": "verified", "refusal": None}

    with patch("app.services.employment.employment_service.verify_document", new=AsyncMock(side_effect=slow_reader)):
        r = await client.post("/verification/income/upload", headers=auth(user), data={"document_type": "payslip"},
                              files={"file": ("p.pdf", b"x", "application/pdf")})
    assert r.status_code == 200, r.text
    assert during == [409, 200]  # a new name waits; the rest of the profile still saves
    saved = await _get(sm, user)
    assert (saved.full_name, saved.income_verified) == ("Arjun Mehta", True)


async def test_a_refused_paper_leaves_the_name_free(client):
    sm = client._sessionmaker
    user = await make_user(sm, "tenant")
    await _set(sm, user, full_name="Arjun Mehta")
    refused = {"verified": False, "status": "rejected", "refusal": "name"}
    with patch("app.services.employment.employment_service.verify_document", new=AsyncMock(return_value=refused)):
        r = await client.post("/verification/income/upload", headers=auth(user), data={"document_type": "payslip"},
                              files={"file": ("p.pdf", b"x", "application/pdf")})
    assert r.status_code == 422
    assert (await _rename(client, user)).status_code == 200


async def test_a_new_name_starts_a_half_finished_identity_check_again(client):
    sm = client._sessionmaker
    user = await make_user(sm, "tenant")
    pending = {"status": "document_uploaded", "redis_key": "k"}
    await _set(sm, user, full_name="Arjun Mehta", identity_verified=False, identity_data=pending)
    assert (await _rename(client, user, "arjun  MEHTA")).status_code == 200
    assert (await _get(sm, user)).identity_data == pending  # same name, nothing lost
    assert (await _rename(client, user)).status_code == 200
    assert (await _get(sm, user)).identity_data is None


@pytest.mark.parametrize("bio", ["Too short", "Write to me at arjun@example.com and I will answer you quickly"])
async def test_a_broken_rule_is_explained_without_repeating_what_was_typed(client, bio, caplog):
    user = await make_user(client._sessionmaker, "tenant")
    r = await client.patch("/auth/me", json={"bio": bio}, headers=auth(user))
    assert r.status_code == 422, r.text
    assert "bio must" in r.json()["detail"][0]["msg"]
    assert bio not in r.text and bio not in caplog.text
