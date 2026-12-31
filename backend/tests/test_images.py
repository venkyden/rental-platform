"""Photos people send are made small without letting one exhaust the server's memory."""
import io
import struct
import zlib

import pytest
from PIL import Image, ImageChops

from app.utils.images import small_jpeg, without_place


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


@pytest.mark.parametrize("size", [(1350, 1800), (1800, 1350), (60, 40)])
@pytest.mark.parametrize("wall", ["white", "black"])
def test_the_mark_shows_in_the_top_right_corner_only(size, wall):
    plain, marked = (Image.open(io.BytesIO(small_jpeg(_saved(Image.new("RGB", size, wall)), 1800, mark)))
                     for mark in ("", "roomivo.eu"))
    left, top, right, bottom = ImageChops.difference(plain, marked).convert("L").point(lambda v: 255 * (v > 24)).getbbox()
    assert marked.size == size
    assert right <= size[0] and bottom < size[1] * 0.5 and (size[0] < 100 or left > size[0] * 0.6)


def _box(name: bytes, *inside: bytes) -> bytes:
    content = b"".join(inside)
    return struct.pack(">I", 8 + len(content)) + name + content


@pytest.mark.parametrize("notes", [
    _box(b"udta", _box(b"\xa9xyz", b"\x00\x12\x15\xc7+48.8577+002.2950/")),
    _box(b"udta", _box(b"loci", b"\x00" * 6 + struct.pack(">ii", 0x00024B80, 0x0030DB90))),
    _box(b"meta", b"com.apple.quicktime.location.ISO6709", b"+48.8577+002.2950+035.120/"),
    _box(b"uuid", b"\xbe\x7a\xcf\xcb" * 4, b"<exif:GPSLatitude>48,51.46N</exif:GPSLatitude>"),
])
def test_a_video_forgets_where_it_was_filmed(notes):
    start, film = _box(b"ftyp", b"mp42" + b"\x00" * 4), _box(b"mdat", bytes(range(256)))
    video = start + _box(b"moov", _box(b"mvhd", b"h" * 20), notes, _box(b"trak", _box(b"tkhd", b"t" * 9), notes)) + film
    clean = without_place(video + notes)
    kept = _box(b"free", b"\x00" * (len(notes) - 8))
    assert clean == start + _box(b"moov", _box(b"mvhd", b"h" * 20), kept, _box(b"trak", _box(b"tkhd", b"t" * 9), kept)) + film + kept


def test_a_place_written_in_the_film_itself_is_zeroed():
    clean = without_place(_box(b"ftyp", b"qt  ") + _box(b"mdat", b"abc-33.8568+151.2153+004.0CRSWGS_84/def"))
    assert clean.endswith(b"abc-00.0000+000.0000+000.0CRSWGS_00/def")


def test_a_video_that_cannot_be_read_is_refused():
    with pytest.raises(ValueError, match="unreadable video"):
        without_place(_box(b"ftyp", b"mp42") + struct.pack(">I", 9999) + b"moov")
