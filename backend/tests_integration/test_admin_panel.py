"""The admin control panel: the emailed code, suspending an account, taking a listing down, the log."""

import re

import pytest

from app.core.cache import cache
from app.core.security import create_access_token
from app.models.property import Property
from app.models.user import User
from app.services.email import email_service
from tests_integration.conftest import auth, make_property, make_user

pytestmark = pytest.mark.asyncio
WHY = "Annonces copiées sur un autre site."


@pytest.fixture
def mail(monkeypatch):
    sent = []

    async def send_email(to, subject, html, text=None, **_):
        sent.append((to, subject, text))
        return True
    monkeypatch.setattr(email_service, "send_email", send_email)
    return sent


@pytest.fixture
def kept(monkeypatch):
    """Redis, in memory."""
    data = {}

    async def get(key):
        return data.get(key)

    async def put(key, value, ttl=0):
        data[key] = value
        return True

    async def delete(key):
        return data.pop(key, None) is not None

    async def count(key, ttl):
        data[key] = data.get(key, 0) + 1
        return data[key]
    for name, fake in (("get", get), ("set", put), ("delete", delete), ("incr_with_expire", count)):
        monkeypatch.setattr(cache, name, fake)
    return data


def _password_only(user):
    token = create_access_token({"sub": user.email, "user_id": str(user.id), "rtv": user.refresh_token_version})
    return {"Authorization": f"Bearer {token}"}


async def _admin(sm, role="admin"):
    admin = await make_user(sm, role)
    async with sm() as s:
        (await s.get(User, admin.id)).available_roles = ["tenant", "admin"]
        await s.commit()
    return admin


def _code(mail):
    return re.search(r"\d{6}", mail[-1][2]).group()


@pytest.mark.parametrize("role", ["admin", "tenant"])
async def test_a_stolen_password_opens_nothing(client, sessionmaker_, kept, mail, role):
    who = _password_only(await _admin(sessionmaker_, role))
    assert (await client.get("/auth/me", headers=who)).status_code == 200
    for method, path in (("GET", "/admin/overview"), ("GET", "/admin/accounts?q=test"), ("GET", "/reports/admin"),
                         ("GET", "/disputes/admin/list"), ("POST", "/gdpr/purge-stale-applications"),
                         ("PATCH", "/auth/me"), ("POST", "/auth/switch-role"), ("POST", "/auth/request-email-change")):
        r = await client.request(method, path, headers=who, json={} if method != "GET" else None)
        assert (r.status_code, r.json()["detail"]) == (403, "admin_code_required"), path


async def test_the_emailed_code_opens_the_panel_once(client, sessionmaker_, kept, mail):
    admin = await _admin(sessionmaker_)
    who = _password_only(admin)
    assert (await client.get("/admin/access", headers=who)).json() == {"open": False}
    assert (await client.post("/admin/access/code", headers=who)).status_code == 200
    assert mail[-1][0] == admin.email
    assert _code(mail) not in str(kept)
    r = await client.post("/admin/access", headers=who, json={"code": _code(mail)})
    assert r.status_code == 200, r.text
    cookie = r.headers["set-cookie"]
    assert "HttpOnly" in cookie and "Secure" in cookie
    client.cookies.clear()
    inside = {**who, "Cookie": cookie.split(";")[0]}
    assert (await client.get("/admin/overview", headers=inside)).status_code == 200
    assert (await client.post("/admin/access", headers=who, json={"code": _code(mail)})).status_code == 400
    # Another admin's pass, or this one after signing out, opens nothing.
    client.cookies.clear()
    other = _password_only(await _admin(sessionmaker_))
    assert (await client.get("/admin/overview", headers={**other, "Cookie": inside["Cookie"]})).status_code == 403
    async with sessionmaker_() as s:
        (await s.get(User, admin.id)).refresh_token_version += 1
        await s.commit()
    fresh = {**auth(admin), "Cookie": inside["Cookie"]}
    assert (await client.get("/admin/overview", headers=fresh)).status_code == 403


async def test_the_code_cannot_be_guessed(client, sessionmaker_, kept, mail):
    who = _password_only(await _admin(sessionmaker_))
    await client.post("/admin/access/code", headers=who)
    wrong = f"{(int(_code(mail)) + 1) % 10**6:06d}"
    for _ in range(5):
        assert (await client.post("/admin/access", headers=who, json={"code": wrong})).status_code == 400
    await client.post("/admin/access/code", headers=who)  # a new code gives no new tries
    assert (await client.post("/admin/access", headers=who, json={"code": _code(mail)})).status_code == 400


async def test_without_redis_nobody_gets_in(client, sessionmaker_, mail):
    who = _password_only(await _admin(sessionmaker_))
    assert (await client.post("/admin/access/code", headers=who)).status_code == 503
    assert (await client.post("/admin/access", headers=who, json={"code": "000000"})).status_code == 400


async def test_others_are_refused(client, sessionmaker_):
    who = auth(await make_user(sessionmaker_, "landlord"))
    for path in ("access", "overview", "accounts?q=test", "listings?q=test", "log"):
        assert (await client.get(f"/admin/{path}", headers=who)).status_code == 403
        assert (await client.get(f"/admin/{path}")).status_code == 401


async def test_suspending_and_restoring(client, sessionmaker_, mail):
    admin, landlord = await _admin(sessionmaker_), await make_user(sessionmaker_, "landlord")
    home = await make_property(sessionmaker_, landlord, status="active")
    found = (await client.get("/admin/accounts", params={"q": landlord.email}, headers=auth(admin))).json()
    assert [(p["id"], p["active"]) for p in found] == [(str(landlord.id), True)]
    assert not {"bio", "phone", "identity_data"} & set(found[0])
    assert (await client.get("/admin/accounts", params={"q": "%%%"}, headers=auth(admin))).json() == []

    url = f"/admin/accounts/{landlord.id}"
    assert (await client.post(f"{url}/suspend", headers=auth(admin), json={"reason": "court"})).status_code == 422
    r = await client.post(f"{url}/suspend", headers=auth(admin), json={"reason": WHY})
    assert r.status_code == 200, r.text
    assert (await client.get("/auth/me", headers=auth(landlord))).status_code == 401
    async with sessionmaker_() as s:
        assert (await s.get(Property, home.id)).status == "inactive"
    assert mail[-1][0] == landlord.email and WHY in mail[-1][2]
    assert (await client.post(f"{url}/suspend", headers=auth(admin), json={"reason": WHY})).status_code == 409

    assert (await client.post(f"{url}/restore", headers=auth(admin), json={"reason": WHY})).status_code == 200
    assert (await client.get("/auth/me", headers=auth(landlord))).status_code == 200
    log = (await client.get("/admin/log", headers=auth(admin))).json()
    assert [(a["action"], a["target_id"], a["admin"]) for a in log[:2]] == [
        ("account_restored", str(landlord.id), admin.email), ("account_suspended", str(landlord.id), admin.email)]


async def test_an_admin_cannot_be_suspended_nor_an_erased_account_restored(client, sessionmaker_, mail):
    admin, gone = await _admin(sessionmaker_), await make_user(sessionmaker_)
    assert (await client.post(f"/admin/accounts/{admin.id}/suspend", headers=auth(admin),
                              json={"reason": WHY})).status_code == 409
    assert (await client.delete("/gdpr/delete", headers=auth(gone))).status_code == 200
    assert (await client.post(f"/admin/accounts/{gone.id}/restore", headers=auth(admin),
                              json={"reason": WHY})).status_code == 404
    assert (await client.get("/admin/accounts", params={"q": str(gone.id)}, headers=auth(admin))).json() == []


async def test_taking_a_listing_down(client, sessionmaker_, mail):
    admin, landlord = await _admin(sessionmaker_), await make_user(sessionmaker_, "landlord")
    home = await make_property(sessionmaker_, landlord, status="active")
    assert len((await client.get("/admin/listings", params={"q": landlord.email}, headers=auth(admin))).json()) == 1
    url, body = f"/reports/admin/listings/{home.id}/take-down", {"category": "scam", "ground": "terms", "reason": WHY}
    assert (await client.post(url, headers=auth(landlord), json=body)).status_code == 403
    r = await client.post(url, headers=auth(admin), json=body)
    assert r.status_code == 200, r.text
    assert [to for to, *_ in mail] == [landlord.email]
    assert "contrôle de Roomivo" in mail[0][2] and "signalement" not in mail[0][2]
    r2 = await client.post(f"/properties/{home.id}/publish", headers=auth(landlord), json={})
    assert r2.status_code in (403, 409, 422)
    assert (await client.post(url, headers=auth(admin), json=body)).status_code == 409
    r = await client.post(f"/reports/admin/{r.json()['id']}/decision", headers=auth(admin),
                          json={"decision": "reversed", "reason": WHY})
    assert r.status_code == 200
    log = (await client.get("/admin/log", headers=auth(admin))).json()
    assert [a["action"] for a in log[:2]] == ["report_reversed", "report_upheld"]
    seen = (await client.get("/admin/overview", headers=auth(admin))).json()
    assert seen["listings"] == {"inactive": 1} and seen["accounts"]["landlord"] == 1


async def test_nobody_hides_behind_an_address_that_looks_erased(client, sessionmaker_, mail):
    admin = await _admin(sessionmaker_)
    hidden = await make_user(sessionmaker_, email="deleted_1@anonymised.roomivo.internal")
    assert len((await client.get("/admin/accounts", params={"q": "deleted_1"}, headers=auth(admin))).json()) == 1
    for act in ("suspend", "restore"):
        r = await client.post(f"/admin/accounts/{hidden.id}/{act}", headers=auth(admin), json={"reason": WHY})
        assert r.status_code == 200, r.text
