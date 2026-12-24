"""Lease PDF download: header auth only, no internals in errors (2026-12-09 scan).

A ?token= query parameter put the session JWT in URLs, where it lands in
browser history, proxy logs and Referer headers; no client used it. A failed
generation echoed str(e) to the caller.
"""

import types
import uuid
from datetime import date
from unittest.mock import AsyncMock, MagicMock, patch

from fastapi.testclient import TestClient

from app.core.database import get_db
from app.core.security import create_access_token
from app.main import app
from app.routers.auth import get_current_user
from tests.conftest import make_mock_user


def _target():
    return app.app if hasattr(app, "app") else app


def test_a_token_in_the_query_string_does_not_authenticate():
    token = create_access_token(data={"sub": "someone@example.com", "user_id": str(uuid.uuid4())})
    client = TestClient(app, base_url="http://testserver/api/v1")
    resp = client.get(f"/leases/{uuid.uuid4()}/download?token={token}")
    assert resp.status_code == 401


def test_a_generation_failure_does_not_echo_internals():
    user = make_mock_user("landlord")
    lease = types.SimpleNamespace(
        id=uuid.uuid4(), property_id=uuid.uuid4(), tenant_id=uuid.uuid4(),
        start_date=date(2027, 1, 1), rent_amount=700, deposit_amount=700, lease_type="meuble",
        charges_amount=0, pdf_path=None, document_hash=None,
    )
    prop = types.SimpleNamespace(id=lease.property_id, landlord_id=user.id, city="Nantes")
    results = [
        MagicMock(scalar_one_or_none=MagicMock(return_value=lease)),
        MagicMock(scalar_one_or_none=MagicMock(return_value=prop)),
        MagicMock(scalar_one=MagicMock(return_value=user)),
        MagicMock(scalar_one=MagicMock(return_value=make_mock_user("tenant"))),
    ]
    session = MagicMock()
    session.execute = AsyncMock(side_effect=results)

    async def db():
        yield session

    target = _target()
    target.dependency_overrides[get_db] = db
    target.dependency_overrides[get_current_user] = lambda: user
    try:
        with patch("app.routers.leases.lease_generator.generate_pdf",
                   side_effect=RuntimeError("/srv/secret/template.docx not found")):
            resp = TestClient(app, base_url="http://testserver/api/v1").get(f"/leases/{lease.id}/download")
    finally:
        target.dependency_overrides.clear()
    assert resp.status_code == 500
    assert "secret" not in resp.text and "template" not in resp.text
