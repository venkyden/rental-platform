import io
import re

# Pillow decoders allowed for uploaded images: the formats users actually send
# (the JPEG opener also handles the multi-picture JPEGs many phones write).
# Keeping the rest of Pillow's decoders out of reach matters while
# CVE-2026-137940 has no fix (see the pip-audit step in .github/workflows/ci.yml).
UPLOAD_IMAGE_FORMATS = ("JPEG", "PNG", "WEBP")
# A few kilobytes can claim to be a picture that fills the memory. An ordinary JPEG is decoded
# smaller, so phone photos (up to 50 million pixels) are fine; anything else is opened whole.
MAX_PIXELS_JPEG = 60_000_000
MAX_PIXELS = 16_000_000


def small_jpeg(content: bytes, longest_side: int = 1280, mark: str = "") -> bytes:
    """A photo made small enough for a document, without what the phone wrote in it (place,
    time, device). ValueError if it can't be read. `mark` is written in the top right corner."""
    from PIL import Image, ImageOps

    try:
        with Image.open(io.BytesIO(content), formats=UPLOAD_IMAGE_FORMATS) as opened:
            # All of this is known before anything is decoded. "MPO" is a JPEG with a second picture.
            shrinks = opened.format in ("JPEG", "MPO") and not opened.info.get("progressive")
            if opened.width * opened.height > (MAX_PIXELS_JPEG if shrinks else MAX_PIXELS):
                raise ValueError("photo too large")
            opened.draft("RGB", (longest_side, longest_side))  # does nothing to other formats
            opened.thumbnail((longest_side, longest_side))
            image = ImageOps.exif_transpose(opened).convert("RGB")
    except ValueError:
        raise
    except Exception as error:  # Pillow raises many kinds on a broken or huge file
        raise ValueError("unreadable photo") from error
    if mark:
        _write(image, mark)
    out = io.BytesIO()
    image.save(out, "JPEG", quality=80)
    return out.getvalue()


def _write(image, mark: str) -> None:
    """Half see-through, with a dark edge so that it shows on a white wall too."""
    from PIL import Image, ImageDraw, ImageFont

    side = min(image.size)
    size = max(10, round(side * 0.04))
    layer = Image.new("RGBA", image.size, (0, 0, 0, 0))
    # Away from the corner itself: the site rounds it.
    ImageDraw.Draw(layer).text(
        (image.width - side * 0.07, side * 0.05), mark, anchor="rt", font=ImageFont.load_default(size),
        fill=(255, 255, 255, 170), stroke_width=max(1, size // 16), stroke_fill=(0, 0, 0, 90))
    image.paste(layer, mask=layer)


# How phones write where a video was filmed, e.g. "+48.8577+002.2950+035.0/".
_FILMED_AT = re.compile(rb"[+-]\d{2,6}\.\d+[+-]\d{3,7}\.\d+(?:[+-]\d+(?:\.\d+)?)?(?:CRS[\w-]+)?/")


def without_place(video: bytes) -> bytes:
    """The same video with its coordinates set to zero. The length can't change: the file holds offsets."""
    return _FILMED_AT.sub(lambda found: re.sub(rb"\d", b"0", found[0]), video)
