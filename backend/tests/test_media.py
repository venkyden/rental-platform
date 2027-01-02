from unittest.mock import AsyncMock, patch

import pytest

from app.routers.media import storage
from app.services.file_kind import kind_of

JPEG = b"\xff\xd8\xff\xe0" + b"\x00" * 20
PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 20


@pytest.mark.parametrize("content, extension", [
    (JPEG, ".jpg"), (PNG, ".png"), (b"RIFF\x00\x00\x00\x00WEBPVP8 ", ".webp"), (b"%PDF-1.7", ".pdf"),
    (b"\x00\x00\x00\x18ftypheic", ".heic"), (b"\x00\x00\x00\x18ftypmp42", ".mp4"),
    (b"\x00\x00\x00\x14ftypqt  ", ".mov"), (b"\x1a\x45\xdf\xa3", ".webm"),
])
def test_a_file_is_known_by_its_contents(content, extension):
    assert kind_of(content).extension == extension


@pytest.mark.parametrize("content", [b"", b"just some text", b"<html><script>alert(1)</script>", b"<svg onload=x>", b"MZ\x90"])
def test_a_renamed_file_is_refused(tenant_client, content):
    assert kind_of(content) is None
    with patch.object(storage, "upload_file", new_callable=AsyncMock) as mock_upload:
        for path in ("/media/upload", "/auth/me/avatar"):
            r = tenant_client.post(path, files={"file": ("photo.jpg", content, "image/jpeg")})
            assert r.status_code == 400
    mock_upload.assert_not_called()


@pytest.mark.parametrize("name, limit", [("a.jpg", "MAX_FILE_MB"), ("a.mp4", "MAX_VIDEO_MB")])
def test_a_file_that_is_too_large_is_refused(tenant_client, monkeypatch, name, limit):
    monkeypatch.setattr(f"app.routers.media.{limit}", 0)
    with patch.object(storage, "upload_file", new_callable=AsyncMock) as mock_upload:
        assert tenant_client.post("/media/upload", files={"file": (name, JPEG, "image/jpeg")}).status_code == 413
    mock_upload.assert_not_called()


def test_the_stored_type_is_the_real_one(tenant_client):
    with patch.object(storage, "upload_file", new_callable=AsyncMock) as mock_upload:
        mock_upload.return_value = {"url": "url", "key": "key", "storage": "local"}
        tenant_client.post("/media/upload", files={"file": ("a.jpg", PNG, "text/html")})
    sent = mock_upload.call_args[1]
    assert sent["content_type"] == "image/png" and sent["filename"].endswith(".png")


def test_upload_media_success(tenant_client):
    # Mock storage service
    with patch.object(storage, "upload_file", new_callable=AsyncMock) as mock_upload:
        mock_upload.return_value = {
            "url": "https://fake-r2.com/test.jpg",
            "key": "incidents/test.jpg",
            "storage": "cloud",
        }

        # Create a fake file
        files = {"file": ("test.jpg", JPEG, "image/jpeg")}

        response = tenant_client.post("/media/upload?folder=incidents", files=files)

        assert response.status_code == 200
        data = response.json()
        assert data["url"] == "https://fake-r2.com/test.jpg"
        assert data["key"] == "incidents/test.jpg"

        # Verify storage called with correct params
        mock_upload.assert_called_once()
        assert mock_upload.call_args[1]["folder"] == "incidents"


def test_upload_media_invalid_type(tenant_client):
    files = {"file": ("malware.exe", b"bad content", "application/x-msdownload")}
    response = tenant_client.post("/media/upload", files=files)
    assert response.status_code == 400
    assert "Invalid file type" in response.json()["detail"]


def test_upload_media_invalid_folder(tenant_client):
    # Should default to "general" or fallback, or error if strict.
    # Code says: if folder not in allowed, folder = "general"
    with patch.object(storage, "upload_file", new_callable=AsyncMock) as mock_upload:
        mock_upload.return_value = {"url": "url", "key": "key", "storage": "local"}

        files = {"file": ("test.png", PNG, "image/png")}
        tenant_client.post("/media/upload?folder=hacker_folder", files=files)

        # Verify fallback
        assert mock_upload.call_args[1]["folder"] == "general"


def test_upload_media_form_folder(tenant_client):
    """Verify folder can be passed via FormData body"""
    with patch.object(storage, "upload_file", new_callable=AsyncMock) as mock_upload:
        mock_upload.return_value = {"url": "url", "key": "key", "storage": "local"}

        files = {"file": ("test.png", PNG, "image/png")}
        data = {"folder": "incidents"}
        response = tenant_client.post("/media/upload", files=files, data=data)

        assert response.status_code == 200
        assert mock_upload.call_args[1]["folder"] == "incidents"


@pytest.mark.asyncio
@pytest.mark.parametrize("kind, expected", [("video/mp4", "attachment"), ("image/jpeg", None)])
async def test_only_videos_are_stored_as_downloads(monkeypatch, kind, expected):
    """The page plays a video all the same; the link offered to a browser that can't saves it."""
    import io
    from unittest.mock import MagicMock
    from app.services.storage import CloudStorageService
    monkeypatch.setattr(CloudStorageService, "__init__", lambda self: None)
    storage = CloudStorageService()
    storage.client, storage.is_local, storage.bucket_name, storage.public_url = MagicMock(), False, "b", "https://media.test"
    storage._is_production = False
    await storage.upload_file(io.BytesIO(b"x"), "a.bin", kind)
    assert storage.client.put_object.call_args.kwargs.get("ContentDisposition") == expected
