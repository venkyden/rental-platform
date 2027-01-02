"""The copy of a lease the parties keep: the file both signed, then their signatures."""

import base64
import binascii
from html import escape
from typing import Mapping

import fitz

from app.services.inventory_document import _moment as moment

_ROLES = {"landlord": "Le bailleur", "tenant": "Le locataire"}
_INK = (0.1, 0.24, 0.43)


def _drawn(signature: str) -> bytes | None:
    """The picture of a signature drawn on screen; a typed one has none."""
    if not signature.startswith("data:image/"):
        return None
    try:
        picture = base64.b64decode(signature.partition(",")[2], validate=True)
        fitz.Pixmap(picture)
        return picture
    except (binascii.Error, RuntimeError, ValueError):
        return None


def signed_copy(content: bytes, manifest: Mapping, signatures: Mapping[str, str]) -> bytes:
    """`signatures`: what each party drew or typed. The signed file itself is not changed."""
    with fitz.open(stream=content, filetype="pdf") as doc:
        page = doc.new_page(width=595, height=842)

        def write(top: float, height: float, html: str, size: float = 9.5) -> None:
            page.insert_htmlbox(fitz.Rect(56, top, 539, top + height), html,
                                css=f"* {{font-family: sans-serif; font-size: {size}pt;}}")

        page.insert_text((56, 66), "Signatures", fontsize=16)
        top = 88
        for entry in manifest["signatures"]:
            mandate = ", au nom du propriétaire" if entry.get("for_owner") else ""
            write(top, 34, f"<b>{_ROLES[entry['party']]}{mandate} : {escape(entry['display_name'])}</b><br/>Signé "
                           f"électroniquement le {moment(entry['signed_at'])}, avec un code envoyé par e-mail.")
            frame = fitz.Rect(56, top + 38, 316, top + 138)
            page.draw_rect(frame, color=(0.75, 0.75, 0.75), width=0.5)
            signature = signatures.get(entry["party"]) or ""
            if picture := _drawn(signature):
                page.insert_image(frame + (6, 6, -6, -6), stream=picture)
            else:
                name = signature.removeprefix("typed:") if signature.startswith("typed:") else entry["display_name"]
                page.insert_htmlbox(frame + (12, 34, -12, -10), escape(name),
                                    css=f"* {{font-family: serif; font-style: italic; font-size: 22pt; color: rgb{tuple(int(c * 255) for c in _INK)};}}")
            top += 166
        mark = manifest["document_hash"]
        write(top + 10, 60, f"{escape(manifest['disclaimer'])}", 8)
        write(top + 76, 60, "Empreinte SHA-256 du bail signé, sans cette page :<br/>"
                            f"<span style='font-family: monospace'>{mark[:32]}<br/>{mark[32:]}</span><br/>"
                            f"Identifiant : <span style='font-family: monospace'>{escape(manifest['manifest_id'])}</span>", 8)
        return doc.tobytes(garbage=3, deflate=True)
