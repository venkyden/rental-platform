"""Photos people send are made small without letting one exhaust the server's memory."""
import io
import struct
import zlib

import pytest
from PIL import Image

from app.utils.images import small_jpeg


def _saved(image, kind="JPEG", **options) -> bytes:
    out = io.BytesIO()
    image.save(out, kind, **options)
    return out.getvalue()


def _png_claiming(width: int, height: int) -> bytes:
    def chunk(name, data):
        return struct.pack(">I", len(data)) + name + data + struct.pack(">I", zlib.crc32(name + data))
    header = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(b"")) + chunk(b"IEND", b"")


def test_a_picture_too_big_to_open_is_refused_before_it_is_decoded(monkeypatch):
    from PIL import PngImagePlugin

    def decoded(self):
        raise AssertionError("decoded")
    monkeypatch.setattr(PngImagePlugin.PngImageFile, "load", decoded)
    with pytest.raises(ValueError, match="too large"):
        small_jpeg(_png_claiming(10_000, 7_000))


def test_a_48_megapixel_phone_photo_passes():
    small = Image.open(io.BytesIO(small_jpeg(_saved(Image.new("RGB", (8000, 6000), "red")))))
    assert small.size == (1280, 960)


@pytest.mark.parametrize("kind, options", [("PNG", {}), ("WEBP", {}), ("JPEG", {"progressive": True})])
def test_a_picture_that_must_be_opened_whole_has_a_lower_limit(kind, options):
    def picture(width, height):
        return _saved(Image.new("RGB", (width, height), "red"), kind, **options)
    with pytest.raises(ValueError, match="too large"):
        small_jpeg(picture(5000, 4000))
    assert Image.open(io.BytesIO(small_jpeg(picture(4000, 3000)))).size == (1280, 960)


def test_a_large_phone_photo_with_a_second_picture_inside_passes():
    second = Image.new("RGB", (400, 300), "blue")
    photo = _saved(Image.new("RGB", (8000, 6000), "red"), "MPO", save_all=True, append_images=[second])
    assert Image.open(io.BytesIO(small_jpeg(photo))).size == (1280, 960)


def test_a_photo_taken_sideways_is_turned_upright():
    exif = Image.Exif()
    exif[0x0112] = 6  # turn a quarter clockwise to see it upright
    photo = Image.new("RGB", (400, 200), "blue")
    photo.paste("red", (0, 0, 40, 200))  # the left edge ends up on top
    small = Image.open(io.BytesIO(small_jpeg(_saved(photo, exif=exif))))
    assert small.size == (200, 400)
    red, _, blue = small.getpixel((100, 10))
    assert red > 200 > blue


def test_a_file_that_is_not_a_photo_is_refused():
    with pytest.raises(ValueError):
        small_jpeg(b"not a photo")
