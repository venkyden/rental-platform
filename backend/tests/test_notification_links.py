"""
Every link the backend sends a user to must open a real page.

Notification action_urls reach the in-app bell, email and WhatsApp; the
transactional emails carry their own links. A link to a route the frontend
does not have is a 404 the user hits from a message we sent them. This test
collects every such link and resolves it against the page directories under
frontend/app (a ``[param]`` directory matches any segment).
"""

import inspect
import re
import uuid
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.services.email import EmailService
from app.services.notification_service import NotificationService, current_link

FRONTEND_APP = Path(__file__).resolve().parents[2] / "frontend" / "app"
FRONTEND_URL = "https://roomivo.test"

# notify_new_match receives its URL from the caller and has no caller:
# counterparty matching is disabled (CLAUDE.md), so it produces no link.
_CALLER_SUPPLIED_URL = {"notify_new_match"}

pytestmark = pytest.mark.skipif(
    not FRONTEND_APP.is_dir(), reason="frontend/app not checked out next to backend/"
)


def _page_exists(url: str) -> bool:
    path = url.split("?", 1)[0].split("#", 1)[0]
    node = FRONTEND_APP
    for segment in [s for s in path.split("/") if s]:
        exact = node / segment
        if exact.is_dir():
            node = exact
            continue
        dynamic = [d for d in node.iterdir() if d.is_dir() and re.fullmatch(r"\[[^\]]+\]", d.name)]
        if not dynamic:
            return False
        node = dynamic[0]
    return (node / "page.tsx").is_file()


def _fake_args(method):
    args = {}
    for name, param in inspect.signature(method).parameters.items():
        if name == "self":
            continue
        if param.default is not inspect.Parameter.empty:
            continue
        annotation = param.annotation
        if annotation is uuid.UUID or name.endswith("_id"):
            args[name] = uuid.uuid4()
        elif annotation is int:
            args[name] = 1
        else:
            args[name] = "x"
    return args


async def _notification_urls() -> dict:
    service = NotificationService(db=MagicMock())
    captured: dict = {}
    for name, method in inspect.getmembers(service, inspect.ismethod):
        if not name.startswith("notify_") or name in _CALLER_SUPPLIED_URL:
            continue
        kwargs = _fake_args(method)
        calls = []
        with patch.object(service, "create_notification", AsyncMock()) as create, patch.object(
            service, "_send_via_preferred_channels", AsyncMock()
        ) as send:
            await method(**kwargs)
            calls = create.call_args_list + send.call_args_list
            # notify_visit_scheduled has a landlord variant; cover it too.
            if "is_landlord" in inspect.signature(method).parameters:
                await method(**kwargs, is_landlord=True)
                calls = create.call_args_list + send.call_args_list
        urls = {c.kwargs["action_url"] for c in calls if c.kwargs.get("action_url")}
        assert urls, f"{name} produced no action_url"
        captured[name] = urls
    return captured


async def test_every_notification_link_opens_a_page():
    captured = await _notification_urls()
    assert "notify_application_received" in captured  # the collector found the methods
    dead = {name: sorted(u for u in urls if not _page_exists(u)) for name, urls in captured.items()}
    dead = {k: v for k, v in dead.items() if v}
    assert not dead, f"notification links with no frontend page: {dead}"


async def test_application_links_go_to_each_sides_list():
    captured = await _notification_urls()
    assert captured["notify_application_received"] == {"/applications/received"}
    assert captured["notify_application_status_changed"] == {"/applications"}
    assert all(u.startswith("/inbox?conversation=") for u in captured["notify_new_message"])
    assert captured["notify_visit_scheduled"] == {"/dashboard"}
    assert captured["notify_verification_complete"] == {"/verification"}


async def test_every_email_link_opens_a_page(monkeypatch):
    monkeypatch.setenv("FRONTEND_URL", FRONTEND_URL)
    monkeypatch.delenv("RESEND_API_KEY", raising=False)
    service = EmailService()
    sent: list = []

    async def capture(to_email, subject, html_content, text_content=None):
        sent.append(html_content + (text_content or ""))
        return True

    service.send_email = capture
    for name, method in inspect.getmembers(service, inspect.ismethod):
        if not name.startswith("send_") or name == "send_email":
            continue
        kwargs = {k: ("Ada Lovelace" if "name" in k else "x") for k in _fake_args(method)}
        await method(**kwargs)

    links = set()
    for body in sent:
        links.update(re.findall(re.escape(FRONTEND_URL) + r"(/[^\s\"'<>]*)", body))
    assert links, "no frontend links found in any email"
    dead = sorted(u for u in links if not _page_exists(u))
    assert not dead, f"email links with no frontend page: {dead}"


@pytest.mark.parametrize("stored, landlord, expected", [
    ("/profile/verification", False, "/verification"),
    ("/messages/3f1c2a9e-0000-4000-8000-000000000001", False, "/inbox?conversation=3f1c2a9e-0000-4000-8000-000000000001"),
    ("/visits/3f1c2a9e-0000-4000-8000-000000000001", True, "/dashboard"),
    ("/applications/3f1c2a9e-0000-4000-8000-000000000001", True, "/applications/received"),
    ("/applications/3f1c2a9e-0000-4000-8000-000000000001", False, "/applications"),
    # Already valid: left alone.
    ("/applications/3f1c2a9e-0000-4000-8000-000000000001/lease", False, "/applications/3f1c2a9e-0000-4000-8000-000000000001/lease"),
    ("/applications/received", True, "/applications/received"),
    ("/disputes/abc", False, "/disputes/abc"),
    (None, False, None),
])
def test_stored_links_are_corrected_on_read(stored, landlord, expected):
    assert current_link(stored, is_landlord=landlord) == expected
