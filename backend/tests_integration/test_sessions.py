"""How long a session lasts: until the browser closes or an hour of silence, unless the person chose to stay."""

import time

import pytest

from app.core.security import create_refresh_token, verify_token
from app.models.user import User
from tests_integration.conftest import auth, make_user

pytestmark = pytest.mark.asyncio


async def _sign_in(client, user, **choice):
    client.cookies.clear()
    r = await client.post("/auth/login", data={"username": user.email, "password": "Passw0rd!23", **choice})
    assert r.status_code == 200, r.text
    return r, _kept(r)


def _kept(response):
    cookie = next(c for c in response.headers.get_list("set-cookie") if c.startswith("refresh_token="))
    token = verify_token(cookie.split(";")[0].split("=", 1)[1])
    return "Max-Age" in cookie, round((token["exp"] - time.time()) / 60), token


async def _renew(client, user, **claims):
    token = create_refresh_token({"sub": user.email, "user_id": str(user.id), "version": 1, **claims})
    client.cookies.clear()
    return await client.post("/auth/refresh", headers={"Cookie": f"refresh_token={token}"})


async def test_by_default_the_session_ends_with_the_browser(client, sessionmaker_):
    user = await make_user(sessionmaker_)
    r, (outlives_browser, minutes, token) = await _sign_in(client, user)
    assert (outlives_browser, minutes, r.json()["stay"]) == (False, 75, False)
    r = await _renew(client, user, **{k: token[k] for k in ("stay", "since", "version")})
    outlives_browser, minutes, renewed = _kept(r)
    assert (outlives_browser, minutes, renewed["since"]) == (False, 75, token["since"])


async def test_staying_signed_in_is_a_choice_and_lasts_a_month_at_most(client, sessionmaker_):
    user = await make_user(sessionmaker_)
    r, (outlives_browser, minutes, _) = await _sign_in(client, user, stay="true")
    assert (outlives_browser, minutes, r.json()["stay"]) == (True, 7 * 24 * 60, True)
    day = 24 * 3600
    r = await _renew(client, user, stay=True, since=time.time() - 29 * day)
    assert r.status_code == 200 and _kept(r)[0]
    assert (await _renew(client, user, stay=True, since=time.time() - 31 * day)).status_code == 401


async def test_a_session_from_before_this_rule_is_shortened(client, sessionmaker_):
    r = await _renew(client, await make_user(sessionmaker_))
    assert r.status_code == 200 and _kept(r)[:2] == (False, 75)


async def test_an_admin_never_stays_signed_in(client, sessionmaker_):
    r, (outlives_browser, *_) = await _sign_in(client, await make_user(sessionmaker_, "admin"), stay="true")
    assert not outlives_browser and r.json()["stay"] is False


@pytest.mark.parametrize("path, version", [("/auth/logout", 2), ("/auth/logout?this_browser=true", 1)])
async def test_silence_ends_this_browser_only(client, sessionmaker_, path, version):
    user = await make_user(sessionmaker_)
    r = await client.post(path, headers=auth(user))
    assert r.status_code == 200 and 'refresh_token=""' in str(r.headers.get_list("set-cookie"))
    async with sessionmaker_() as s:
        assert (await s.get(User, user.id)).refresh_token_version == version


async def test_a_copied_cookie_stops_working_after_an_hour_of_silence(client, sessionmaker_, fake_cache):
    user = await make_user(sessionmaker_)
    _, (*_, token) = await _sign_in(client, user)
    _, (*_, elsewhere) = await _sign_in(client, user)
    claims = lambda t: {k: t[k] for k in ("stay", "since", "version", "sid")}  # noqa: E731
    r = await _renew(client, user, **claims(token))
    renewed = _kept(r)[2]
    assert renewed["sid"] == token["sid"] != elsewhere["sid"]
    cookie = create_refresh_token({"sub": user.email, "user_id": str(user.id), **claims(renewed)})
    client.cookies.clear()
    r = await client.post("/auth/logout?this_browser=true", headers={"Cookie": f"refresh_token={cookie}"})
    assert r.status_code == 200
    for claimed, status in ((token, 401), (renewed, 401), (elsewhere, 200)):
        assert (await _renew(client, user, **claims(claimed))).status_code == status


async def test_an_admin_needs_a_new_code_after_an_hour_of_silence(client, sessionmaker_):
    admin = await make_user(sessionmaker_, "admin")
    r = await client.post("/auth/logout?this_browser=true", headers=auth(admin))
    assert r.status_code == 200 and 'admin_pass=""' in str(r.headers.get_list("set-cookie"))
    async with sessionmaker_() as s:
        assert (await s.get(User, admin.id)).refresh_token_version == 2  # the old pass names version 1


async def test_without_the_cache_silence_ends_every_session_rather_than_none(client, sessionmaker_):
    user = await make_user(sessionmaker_)
    cookie = create_refresh_token({"sub": user.email, "user_id": str(user.id), "version": 1, "sid": "a"})
    await client.post("/auth/logout?this_browser=true", headers={"Cookie": f"refresh_token={cookie}"})
    assert (await _renew(client, user, sid="b")).status_code == 401
