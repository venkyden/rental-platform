"""Source documents are never stored (CLAUDE.md boundary: no ID/financial docs at rest).

/documents/upload used to keep IDs, payslips and tax notices in object storage
indefinitely, with the client's content type trusted and a possibly permanent
public URL. Uploads are now refused; what was stored can still be listed (no
URL) and deleted by its owner.
"""

import types
import uuid
from datetime import datetime
from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi.testclient import TestClient

from app.core.database import get_db
from app.main import app
from app.routers.auth import get_current_user
from app.services.storage import storage
from tests.conftest import make_mock_user


@pytest.fixture
def stored_doc():
    return types.SimpleNamespace(
        id=uuid.uuid4(), file_name="payslip.pdf", document_type="pays_slip",
        verification_status="pending", created_at=datetime(2026, 1, 1),
        file_url="https://cdn.example/documents/u/payslip.pdf",
    )


@pytest.fixture
def client(monkeypatch, stored_doc):
    upload = AsyncMock()
    monkeypatch.setattr(storage, "upload_file", upload)
    session = MagicMock()
    session.execute = AsyncMock(return_value=MagicMock(
        scalars=MagicMock(return_value=MagicMock(all=MagicMock(return_value=[stored_doc])))
    ))
    session.add = MagicMock()
    session.commit = AsyncMock()

    async def db():
        yield session

    target = app.app if hasattr(app, "app") else app
    target.dependency_overrides[get_db] = db
    target.dependency_overrides[get_current_user] = lambda: make_mock_user("tenant")
    c = TestClient(app, base_url="http://testserver/api/v1")
    c.upload, c.session = upload, session
    yield c
    target.dependency_overrides.clear()


@pytest.mark.parametrize("path", ["/documents/upload", "/documents/verify/income"])
def test_uploads_are_refused_and_nothing_is_stored(client, path):
    resp = client.post(path, files={"file": ("id.jpg", b"\xff\xd8 fake", "image/jpeg")},
                       data={"document_type": "identity"})
    assert resp.status_code == 410
    client.upload.assert_not_called()
    client.session.add.assert_not_called()


def test_listing_never_returns_a_file_url(client, stored_doc):
    resp = client.get("/documents")
    assert resp.status_code == 200
    [item] = resp.json()
    assert item["file_name"] == "payslip.pdf"
    assert "file_url" not in item
