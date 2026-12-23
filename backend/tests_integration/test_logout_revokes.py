"""Logging out ends the session on the server even when the access token has
expired: the refresh cookie names the session, so a copy of it stops working."""

import pytest

from app.core.security import create_refresh_token
from app.models.user import User
from tests_integration.conftest import auth, make_user

pytestmark = pytest.mark.asyncio


def _cookie(user, version=1):
    return create_refresh_token({"sub": user.email, "user_id": str(user.id), "version": version})


async def _version(sm, user):
    async with sm() as s:
        return (await s.get(User, user.id)).refresh_token_version


async def test_logout_with_only_the_refresh_cookie_revokes(client, sessionmaker_):
    user = await make_user(sessionmaker_)
    stolen = _cookie(user)

    r = await client.post("/auth/logout", cookies={"refresh_token": stolen})  # no bearer token
    assert r.status_code == 200
    assert await _version(sessionmaker_, user) == 2

    client.cookies.clear()
    r = await client.post("/auth/refresh", cookies={"refresh_token": stolen})
    assert r.status_code == 401


async def test_logout_with_a_fresh_access_token_still_revokes(client, sessionmaker_):
    user = await make_user(sessionmaker_)
    r = await client.post("/auth/logout", headers=auth(user))
    assert r.status_code == 200
    assert await _version(sessionmaker_, user) == 2


async def test_an_already_revoked_cookie_does_not_bump_again(client, sessionmaker_):
    user = await make_user(sessionmaker_)
    old = _cookie(user, version=1)
    await client.post("/auth/logout", cookies={"refresh_token": old})
    client.cookies.clear()
    await client.post("/auth/logout", cookies={"refresh_token": old})
    assert await _version(sessionmaker_, user) == 2


async def test_logout_without_any_credential_is_harmless(client, sessionmaker_):
    r = await client.post("/auth/logout")
    assert r.status_code == 200


async def test_another_site_cannot_log_a_user_out(client, sessionmaker_):
    user = await make_user(sessionmaker_)
    r = await client.post("/auth/logout", cookies={"refresh_token": _cookie(user)},
                          headers={"Origin": "https://evil.example"})
    assert r.status_code == 403
    assert await _version(sessionmaker_, user) == 1
