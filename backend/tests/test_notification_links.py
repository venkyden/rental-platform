"""Every notification links to a page that exists (2026-12-09 scan).

Links to /profile/verification, /messages/{id}, /visits/{id} and
/applications/{id} all led to 404s. New notifications use real pages, and
links already stored are corrected when notifications are read.
"""

import uuid
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock

import pytest

from app.services.notification_service import NotificationService, current_link

APP_DIR = Path(__file__).resolve().parents[2] / "frontend" / "app"


def _page_exists(url: str) -> bool:
    """True if a Next.js app-router page serves this path ([param] folders match any segment)."""
    here = APP_DIR
    for segment in url.split("?", 1)[0].strip("/").split("/"):
        if not segment:
            continue
        if (here / segment).is_dir():
            here = here / segment
            continue
        dynamic = [d for d in here.iterdir() if d.is_dir() and d.name.startswith("[")]
        if not dynamic:
            return False
        here = dynamic[0]
    return (here / "page.tsx").exists()


@pytest.fixture
def created_links(monkeypatch):
    links = []
    service = NotificationService(MagicMock())

    async def capture(**kwargs):
        links.append(kwargs.get("action_url"))

    monkeypatch.setattr(service, "create_notification", capture)
    monkeypatch.setattr(service, "_send_via_preferred_channels", AsyncMock())
    return service, links


async def test_every_generated_link_reaches_a_page(created_links):
    service, links = created_links
    uid, oid = uuid.uuid4(), uuid.uuid4()
    await service.notify_application_received(uid, "Jean", "Studio", oid)
    await service.notify_application_status_changed(uid, "Studio", "approved", oid)
    await service.notify_visit_scheduled(uid, "Studio", "2027-01-01", oid)
    await service.notify_new_message(uid, "Jean", "Bonjour", oid)
    await service.notify_verification_complete(uid, "identity")
    await service.notify_dispute_created(uid, "Jean", "Studio", oid)
    await service.notify_lease_ready_to_sign(uid, oid)
    await service.notify_lease_fully_signed(uid, oid)
    assert links and all(links)
    missing = [url for url in links if not _page_exists(url)]
    assert not missing, f"notification links with no page: {missing}"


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
