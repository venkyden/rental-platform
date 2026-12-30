import io

# Pillow decoders allowed for uploaded images: the formats users actually send
# (the JPEG opener also handles the multi-picture JPEGs many phones write).
# Keeping the rest of Pillow's decoders out of reach matters while
# CVE-2026-137940 has no fix (see the pip-audit step in .github/workflows/ci.yml).
UPLOAD_IMAGE_FORMATS = ("JPEG", "PNG", "WEBP")
# A few kilobytes can claim to be a picture that fills the memory. An ordinary JPEG is decoded
# smaller, so phone photos (up to 50 million pixels) are fine; anything else is opened whole.
MAX_PIXELS_JPEG = 60_000_000
MAX_PIXELS = 16_000_000


def small_jpeg(content: bytes, longest_side: int = 1280) -> bytes:
    """A photo made small enough for a document, without what the phone wrote in it (place,
    time, device). ValueError if it can't be read."""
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
    out = io.BytesIO()
    image.save(out, "JPEG", quality=80)
    return out.getvalue()
