"""What an uploaded file really is, read from its first bytes: its name and the type the
browser declares are whatever the sender wrote."""

from typing import NamedTuple, Optional


class FileKind(NamedTuple):
    mime: str
    extension: str

    @property
    def is_video(self) -> bool:
        return self.mime.startswith("video/")

    @property
    def is_image(self) -> bool:
        return self.mime.startswith("image/")


_HEIF = {b"heic", b"heix", b"hevc", b"heim", b"heis", b"mif1", b"msf1", b"heif"}


def kind_of(content: bytes) -> Optional[FileKind]:
    if content.startswith(b"\xff\xd8\xff"):
        return FileKind("image/jpeg", ".jpg")
    if content.startswith(b"\x89PNG\r\n\x1a\n"):
        return FileKind("image/png", ".png")
    if content.startswith(b"%PDF-"):
        return FileKind("application/pdf", ".pdf")
    if content.startswith(b"\x1a\x45\xdf\xa3"):
        return FileKind("video/webm", ".webm")
    if content[:4] == b"RIFF":
        return {b"WEBP": FileKind("image/webp", ".webp"),
                b"AVI ": FileKind("video/x-msvideo", ".avi")}.get(content[8:12])
    if content[4:8] == b"ftyp":
        brand = content[8:12]
        if brand in _HEIF:
            return FileKind("image/heic", ".heic")
        if brand == b"avif":
            return None
        return FileKind("video/quicktime", ".mov") if brand == b"qt  " else FileKind("video/mp4", ".mp4")
    if content[4:8] in (b"moov", b"wide", b"mdat"):  # older iPhone and QuickTime videos
        return FileKind("video/quicktime", ".mov")
    return None
