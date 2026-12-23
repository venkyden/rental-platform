"""Uploaded images are decoded only by the Pillow decoders we need.

CVE-2026-137940 affects every Pillow release and has no fix yet (the CI audit
skips it, see .github/workflows/ci.yml). Limiting Image.open to the formats
users actually send keeps the rest of Pillow's decoders out of reach.
"""

import ast
import io
from pathlib import Path

import pytest
from PIL import Image, UnidentifiedImageError

from app.utils.images import UPLOAD_IMAGE_FORMATS

APP = Path(__file__).resolve().parents[1] / "app"


def test_every_image_open_in_the_app_names_its_formats():
    unrestricted = []
    for path in APP.rglob("*.py"):
        for node in ast.walk(ast.parse(path.read_text())):
            if (isinstance(node, ast.Call) and isinstance(node.func, ast.Attribute)
                    and node.func.attr == "open" and getattr(node.func.value, "id", "") == "Image"
                    and not any(k.arg == "formats" for k in node.keywords)):
                unrestricted.append(f"{path.relative_to(APP)}:{node.lineno}")
    assert not unrestricted, f"Image.open without formats=: {unrestricted}"


def test_an_unexpected_format_is_refused():
    buf = io.BytesIO()
    Image.new("RGB", (4, 4)).save(buf, format="GIF")
    with pytest.raises(UnidentifiedImageError):
        Image.open(io.BytesIO(buf.getvalue()), formats=UPLOAD_IMAGE_FORMATS)


@pytest.mark.parametrize("fmt", ["JPEG", "PNG", "WEBP"])
def test_the_formats_users_send_still_open(fmt):
    buf = io.BytesIO()
    Image.new("RGB", (4, 4)).save(buf, format=fmt)
    assert Image.open(io.BytesIO(buf.getvalue()), formats=UPLOAD_IMAGE_FORMATS).format == fmt
