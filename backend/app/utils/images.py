import io

# Pillow decoders allowed for uploaded images: the formats users actually send
# (the JPEG opener also handles the multi-picture JPEGs many phones write).
# Keeping the rest of Pillow's decoders out of reach matters while
# CVE-2026-137940 has no fix (see the pip-audit step in .github/workflows/ci.yml).
UPLOAD_IMAGE_FORMATS = ("JPEG", "PNG", "WEBP")
# A few kilobytes can claim to be a picture that fills the memory. Phones go up to 50 million.
MAX_PIXELS = 60_000_000


def small_jpeg(content: bytes, longest_side: int = 1280) -> bytes:
    """A photo made small enough for a document, without what the phone wrote in it (place,
    time, device). ValueError if it can't be read."""
    from PIL import Image, ImageOps

    try:
        with Image.open(io.BytesIO(content), formats=UPLOAD_IMAGE_FORMATS) as opened:
            if opened.width * opened.height > MAX_PIXELS:  # known before anything is decoded
                raise ValueError("photo too large")
            opened.draft("RGB", (longest_side, longest_side))  # JPEG only: decoded smaller
            opened.thumbnail((longest_side, longest_side))
            image = ImageOps.exif_transpose(opened).convert("RGB")
    except ValueError:
        raise
    except Exception as error:  # Pillow raises many kinds on a broken or huge file
        raise ValueError("unreadable photo") from error
    out = io.BytesIO()
    image.save(out, "JPEG", quality=80)
    return out.getvalue()
