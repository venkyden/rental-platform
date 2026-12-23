"""Migration a7c2e4f6b8d0 repoints stored notification links that led to a 404."""

import os
import subprocess
import sys
import uuid
from pathlib import Path

import pytest

from app.models.notification import Notification
from tests_integration.conftest import make_application, make_property, make_user

BACKEND = Path(__file__).resolve().parents[1]


def _alembic(*args):
    result = subprocess.run([sys.executable, "-m", "alembic", *args], cwd=BACKEND, env={**os.environ},
                            capture_output=True, text=True, timeout=120)
    assert result.returncode == 0, result.stderr[-2000:]


async def _note(sm, user, url):
    async with sm() as s:
        n = Notification(id=uuid.uuid4(), user_id=user.id, type="system", title="t", message="m", action_url=url)
        s.add(n)
        await s.commit()
        return n.id


@pytest.mark.asyncio
async def test_migration_repoints_dead_links(sessionmaker_):
    sm = sessionmaker_
    landlord = await make_user(sm, "landlord")
    tenant = await make_user(sm, "tenant")
    app_ = await make_application(sm, tenant, await make_property(sm, landlord, status="active"))

    conversation_id = uuid.uuid4()
    ids = {
        "landlord_app": await _note(sm, landlord, f"/applications/{app_.id}"),
        "tenant_app": await _note(sm, tenant, f"/applications/{app_.id}"),
        "gone_app": await _note(sm, tenant, f"/applications/{uuid.uuid4()}"),
        "lease": await _note(sm, tenant, f"/applications/{app_.id}/lease"),
        "visit": await _note(sm, tenant, f"/visits/{uuid.uuid4()}"),
        "message": await _note(sm, landlord, f"/messages/{conversation_id}"),
        "verify": await _note(sm, tenant, "/profile/verification"),
        "fine": await _note(sm, tenant, "/leases"),
    }

    _alembic("downgrade", "c4e6a8b0d2f4")
    _alembic("upgrade", "head")

    async with sm() as s:
        url = {k: (await s.get(Notification, v)).action_url for k, v in ids.items()}
    assert url == {
        "landlord_app": "/applications/received",
        "tenant_app": "/applications",
        "gone_app": "/applications",
        "lease": f"/applications/{app_.id}/lease",
        "visit": "/dashboard",
        "message": f"/inbox?conversation={conversation_id}",
        "verify": "/verification",
        "fine": "/leases",
    }
