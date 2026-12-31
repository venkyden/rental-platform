"""An admin account does nothing until a code sent to its mailbox has been typed in this browser."""

import hashlib
import hmac
import secrets
from datetime import timedelta

from fastapi import Request

from app.core.cache import cache
from app.core.config import settings
from app.core.security import create_access_token, verify_token
from app.models.admin_action import AdminAction
from app.models.user import User
from app.services.email import _render, email_service

COOKIE = "admin_pass"
PASS_HOURS = 8
CODE_SECONDS = 600
MAX_TRIES = 5
# Signing in, seeing who is signed in, and typing the code.
_BEFORE_CODE = ("/auth/me", "/auth/me/segment-config", "/admin/access", "/admin/access/code")


def is_admin_account(user: User) -> bool:
    """Whatever role is active: switching role must not get round the code."""
    return user.role == "admin" or "admin" in (user.available_roles or [])


def has_pass(request: Request, user: User) -> bool:
    payload = verify_token(request.cookies.get(COOKIE) or "") or {}
    # Signing out raises the version, which ends the pass too.
    return (payload.get("type") == COOKIE and payload.get("user_id") == str(user.id)
            and payload.get("rtv") == user.refresh_token_version)


def may_proceed(request: Request, user: User) -> bool:
    if not is_admin_account(user) or has_pass(request, user):
        return True
    path = request.url.path.removeprefix("/api/v1")
    return path in _BEFORE_CODE and (path != "/auth/me" or request.method == "GET")


def new_pass(user: User) -> str:
    return create_access_token({"type": COOKIE, "user_id": str(user.id), "rtv": user.refresh_token_version},
                               timedelta(hours=PASS_HOURS))


def _digest(user: User, code: str) -> str:
    return hmac.new(settings.SECRET_KEY.encode(), f"admin:{user.id}:{code}".encode(), hashlib.sha256).hexdigest()


async def send_code(user: User) -> bool:
    code = f"{secrets.randbelow(10**6):06d}"
    if not await cache.set(f"admin_code:{user.id}", _digest(user, code), ttl=CODE_SECONDS):
        return False
    text = (f"Votre code administrateur / Your admin code: {code}\n\n"
            "Il expire dans 10 minutes. Si vous ne vous connectez pas en ce moment, changez votre mot de passe. / "
            "It expires in 10 minutes. If you are not signing in right now, change your password.")
    body = "".join(f"<p>{part}</p>" for part in text.split("\n\n"))
    return await email_service.send_email(
        user.email, "Votre code administrateur / Your admin code — Roomivo", _render(body), text)


async def check_code(user: User, code: str) -> bool:
    """Refuses everything while the tries can't be counted. A new code doesn't give new tries."""
    tries = await cache.incr_with_expire(f"admin_code_tries:{user.id}", 900)
    expected = await cache.get(f"admin_code:{user.id}")
    if not expected or not 1 <= tries <= MAX_TRIES or not hmac.compare_digest(expected, _digest(user, code)):
        return False
    await cache.delete(f"admin_code:{user.id}")
    await cache.delete(f"admin_code_tries:{user.id}")
    return True


def note(db, admin: User, action: str, target_id=None, reason: str | None = None) -> None:
    """Goes into the log with the action itself: both are saved, or neither."""
    db.add(AdminAction(admin_id=admin.id, action=action, target_id=target_id, reason=reason))
