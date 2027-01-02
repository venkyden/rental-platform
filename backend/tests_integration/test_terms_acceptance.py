"""Accepting the terms of use: which version, when, and the 18+ statement."""

import re
from datetime import datetime, timedelta
from pathlib import Path

import pytest
from sqlalchemy import select

from app.core import terms
from app.core.terms import TERMS_VERSION
from app.core.timeutils import naive_utcnow
from app.models.user import User
from tests_integration.conftest import auth, make_user

pytestmark = pytest.mark.asyncio

ACCEPT = {"version": TERMS_VERSION, "adult": True}


async def _kept(client, email):
    async with client._sessionmaker() as s:
        return (await s.execute(select(User).where(User.email == email))).scalar_one().terms_acceptances


async def _register(client, **extra):
    r = await client.post("/auth/register", json={
        "email": "new@example.com", "password": "StrongPass123!", "full_name": "New Person", "role": "tenant", **extra})
    assert r.status_code == 201, r.text
    return r.json()["terms_accepted"]


async def test_signup_keeps_version_and_time(client):
    assert await _register(client, terms_version=TERMS_VERSION, adult=True) is True
    [entry] = await _kept(client, "new@example.com")
    assert (entry["version"], entry["adult"]) == (TERMS_VERSION, True)
    when = datetime.fromisoformat(entry["accepted_at"].removesuffix("Z"))
    assert abs(naive_utcnow() - when) < timedelta(minutes=1)


@pytest.mark.parametrize("sent", [{}, {"terms_version": TERMS_VERSION}, {"adult": True}, {"terms_version": "2020-01", "adult": True}])
async def test_signup_without_a_full_answer_is_asked_later(client, sent):
    assert await _register(client, **sent) is False
    assert await _kept(client, "new@example.com") is None


async def test_account_without_an_answer_accepts_once(client, sessionmaker_):
    user = await make_user(sessionmaker_)
    me = {"headers": auth(user)}
    assert (await client.get("/auth/me", **me)).json()["terms_accepted"] is False
    for _ in range(2):
        r = await client.post("/auth/me/terms", json=ACCEPT, **me)
        assert r.status_code == 200 and r.json()["terms_accepted"] is True
    assert len(await _kept(client, user.email)) == 1
    assert (await client.get("/auth/me", **me)).json()["terms_accepted"] is True


async def test_refused_answers(client, sessionmaker_):
    user = await make_user(sessionmaker_)
    me = {"headers": auth(user)}
    assert (await client.post("/auth/me/terms", json={**ACCEPT, "version": "2020-01"}, **me)).status_code == 409
    assert (await client.post("/auth/me/terms", json={**ACCEPT, "adult": False}, **me)).status_code == 422
    assert (await client.post("/auth/me/terms", json=ACCEPT)).status_code in (401, 403)
    assert await _kept(client, user.email) is None


async def test_new_terms_are_asked_and_the_old_answer_stays(client, sessionmaker_, monkeypatch):
    user = await make_user(sessionmaker_)
    me = {"headers": auth(user)}
    await client.post("/auth/me/terms", json=ACCEPT, **me)
    for place in (terms, *(__import__(m, fromlist=["x"]) for m in ("app.models.user", "app.routers.auth"))):
        monkeypatch.setattr(place, "TERMS_VERSION", "2099-01")
    assert (await client.get("/auth/me", **me)).json()["terms_accepted"] is False
    r = await client.post("/auth/me/terms", json={**ACCEPT, "version": "2099-01"}, **me)
    assert r.json()["terms_accepted"] is True
    assert [a["version"] for a in await _kept(client, user.email)] == [TERMS_VERSION, "2099-01"]


async def test_the_answer_is_in_the_data_copy_and_goes_with_the_account(client, sessionmaker_):
    user = await make_user(sessionmaker_)
    me = {"headers": auth(user)}
    await client.post("/auth/me/terms", json=ACCEPT, **me)
    assert TERMS_VERSION in (await client.get("/gdpr/export", **me)).text
    r = await client.delete("/gdpr/delete", **me)
    assert r.status_code == 200, r.text
    async with sessionmaker_() as s:
        assert (await s.get(User, user.id)).terms_acceptances is None


async def test_site_and_server_agree_on_the_version():
    site = Path(__file__).resolve().parents[2] / "frontend/lib/terms.ts"
    assert re.search(r"TERMS_VERSION = '([^']+)'", site.read_text()).group(1) == TERMS_VERSION
