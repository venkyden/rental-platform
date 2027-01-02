"""
The move-in or move-out inventory as a PDF, in French: what the parties found, room by
room, with their photos. The first file is what both read and sign; the copy they keep
adds the signatures and what was asked for afterwards.
"""

import io
import re
from datetime import datetime
from html import escape
from typing import Mapping, Optional
from zoneinfo import ZoneInfo

import fitz

from app.models.inventory import Inventory, InventoryType, ItemCondition
from app.services.inventory_catalogue import PARTS, word
from app.services.lease_agency import owner_name
from app.services.lease_document import _CSS, _laid_out as laid_out
from app.services.lease_legality import CONTROLS_RE
from app.services.official_lease import address_of

CONDITIONS = {
    ItemCondition.NEW: "Neuf", ItemCondition.GOOD: "Bon état", ItemCondition.FAIR: "État d'usage",
    ItemCondition.POOR: "Mauvais état", ItemCondition.DAMAGED: "Dégradé ou hors service",
    ItemCondition.MISSING: "Absent",
}
METERS = {"cold_water": "Eau froide", "hot_water": "Eau chaude", "electricity": "Électricité", "gas": "Gaz",
          "heat": "Chauffage"}
_LOOK = _CSS + """
h1 { font-size: 16pt; margin: 0 0 4pt 0; } h2 { margin: 14pt 0 5pt 0; color: #7a5a08; } h3 { margin: 9pt 0 3pt 0; }
table { width: 100%; } th { background-color: #f4efe2; text-align: left; } td, th { border-color: #c9c4b6; }
"""
_PARTY = {"landlord": "Le bailleur", "tenant": "Le locataire"}


def _moment(iso: str) -> str:
    return datetime.fromisoformat(iso).astimezone(ZoneInfo("Europe/Paris")).strftime("%d/%m/%Y à %H:%M")


def _day(value) -> str:
    return f"{value[8:10]}/{value[5:7]}/{value[:4]}" if value else ""


def _table(head: list[str], rows: list[list[str]]) -> str:
    """Cells are HTML."""
    def line(cells, tag):
        return "<tr>" + "".join(f"<{tag}>{cell}</{tag}>" for cell in cells) + "</tr>"
    return f"<table>{line(map(escape, head), 'th')}{''.join(line(row, 'td') for row in rows)}</table>"


def _text(value) -> str:
    """What someone typed, safe to print: a control character would end the document there,
    and a word wider than its column would run off the page."""
    text = CONTROLS_RE.sub(" ", str("" if value is None else value))
    return escape(re.sub(r"(\S{30})(?=\S)", r"\1 ", text))


def _state(item) -> str:
    return "Non décrit" if item is None else CONDITIONS.get(item.condition, "")


def _counted(item) -> str:
    count = f"{item.quantity} - " if item is not None and item.quantity is not None else ""
    return count + _state(item)


def _notes(item, numbers: Mapping) -> str:
    seen = [numbers[photo["id"]] for photo in item.photos or [] if photo["id"] in numbers]
    return _text(" ".join(filter(None, [item.notes, f"(photo {', '.join(map(str, seen))})" if seen else ""])))


def _then_and_now(item, before: Mapping, show) -> list[str]:
    """The move-in column next to today's; what has changed since is in bold."""
    first = before.get(item.entry_item_id)
    then, now = show(first), show(item)
    noted = f"{then} - {first.notes}" if first is not None and first.notes else then
    return [_text(noted), _text(now) if then == now else f"<b>{_text(now)}</b>"]


def _rooms_html(items: list, before: Mapping, numbers: Mapping) -> str:
    """Floors, walls, ceilings and fixtures, one table to a room."""
    html = []
    for room in dict.fromkeys(item.category or "" for item in items):
        found = [item for item in items if (item.category or "") == room]
        if before:
            table = _table(["Élément", "À l'entrée", "À la sortie", "Observations"], [
                [_text(word(i.name)[0]), *_then_and_now(i, before, _state), _notes(i, numbers)] for i in found])
        else:
            table = _table(["Élément", "État", "Observations"], [
                [_text(word(i.name)[0]), _text(_state(i)), _notes(i, numbers)] for i in found])
        html.append(f"<h3>{_text(word(room)[0])}</h3>{table}")
    return "".join(html)


def _furniture_html(items: list, before: Mapping, numbers: Mapping) -> str:
    """The furniture and equipment in one list, with how many of each."""
    def named(item) -> list[str]:
        return [_text(word(item.category or "")[0]), _text(word(item.name)[0])]
    if before:
        return _table(["Pièce", "Meuble ou équipement", "À l'entrée", "À la sortie", "Observations"], [
            [*named(i), *_then_and_now(i, before, _counted), _notes(i, numbers)] for i in items])
    return _table(["Pièce", "Meuble ou équipement", "Nombre", "État", "Observations"], [
        [*named(i), "Non indiqué" if i.quantity is None else str(i.quantity), _text(_state(i)), _notes(i, numbers)] for i in items])


def _report_html(report: Inventory, entry: Optional[Inventory], numbers: Mapping) -> str:
    lease, details, leaving = report.lease, report.details or {}, report.type == InventoryType.MOVE_OUT
    known = (entry.details or {}) if entry else {}
    owner = owner_name((lease.terms or {}).get("answers") or {}) if lease.property.by_agency else ""
    facts = [("Établi le", _day(details.get("visit_date"))), ("Logement", address_of(lease.property)),
             ("Bailleur", owner or lease.landlord.full_name), ("Domicile du bailleur", details.get("landlord_address")),
             ("Locataire", lease.tenant.full_name)]
    representative = details.get("representative") or (owner and lease.landlord.full_name)
    if representative:
        facts.append(("Personne mandatée", representative))
    if leaving:
        facts += [("Nouvelle adresse du locataire", details.get("tenant_new_address")),
                  ("État des lieux d'entrée établi le", _day(details.get("entry_date")))]
    title = "État des lieux de sortie" if leaving else "État des lieux d'entrée"
    if lease.lease_type != "vide":
        title += " et inventaire du mobilier"
    html = [f"<h1>{title}</h1>",
            "<p>Établi entre les parties, dans les conditions de l'article 3-2 de la loi n° 89-462 du 6 juillet 1989 "
            "et du décret n° 2016-382 du 30 mars 2016.</p>",
            "<table>", *(f"<tr><td><b>{label}</b></td><td>{_text(value)}</td></tr>"
                         for label, value in facts), "</table>"]

    if leaving and not entry:
        html.append("<p>Aucun état des lieux d'entrée signé sur Roomivo n'a servi de comparaison : l'état du logement à "
                    "l'entrée n'est pas repris ici.</p>")

    def then(items, same, show) -> list[str]:
        """What the move-in report said, for the column next to today's."""
        return [next((show(old) for old in items if same(old)), "Non relevé")] if leaving and entry else []

    extra = ["À l'entrée"] if leaving and entry else []
    html.append("<h2>Compteurs</h2>")
    if details.get("no_meters"):
        html.append("<p>Pas de compteur individuel.</p>")
    else:
        html.append(_table(["Compteur", "Numéro", *extra, "Relevé"], [
            [METERS[m["kind"]], _text(m["number"]),
             *then(known.get("meters", []), lambda old, m=m: old["kind"] == m["kind"] and old["number"] == m["number"],
                   lambda old: _text(old["reading"])), _text(m["reading"])] for m in details.get("meters", [])]))
    html.append("<h2>Clés et moyens d'accès</h2>")
    html.append(_table(["Clé, badge ou code", *extra, "Rendus" if leaving else "Remis"], [
        [_text(k["what"]), *then(known.get("keys", []), lambda old, k=k: old["what"] == k["what"],
                                 lambda old: _text(old["count"])), _text(k["count"])] for k in details.get("keys", [])]))
    html.append("<h2>État du logement, pièce par pièce</h2>")
    before = {item.id: item for item in entry.items} if entry else {}
    furniture = [item for item in report.items if item.name not in PARTS]
    html.append(_rooms_html([item for item in report.items if item.name in PARTS], before, numbers))
    if furniture:
        html.append(f"<h2>Inventaire et état du mobilier et des équipements</h2>{_furniture_html(furniture, before, numbers)}")
    if details.get("remarks"):
        html.append(f"<h2>Remarques</h2><p>{_text(details['remarks'])}</p>")
    html.append("<h2>Après la signature</h2><p>Chaque partie reçoit un exemplaire par voie électronique.</p>")
    if leaving:
        html.append("<p>Les différences dues à la vétusté, c'est-à-dire à l'usure normale, ne peuvent pas entraîner de "
                    "retenue sur le dépôt de garantie. Il est rendu dans un délai d'un mois à compter de la remise des clés "
                    "si l'état des lieux de sortie est conforme à celui d'entrée, et de deux mois dans le cas contraire.</p>")
    else:
        html.append("<p>Le locataire peut demander au bailleur de compléter cet état des "
                    "lieux dans les 10 jours qui suivent son établissement et, pour le chauffage, pendant le premier "
                    "mois de la période de chauffe. En cas de refus, il peut saisir la commission départementale de "
                    "conciliation.</p>")
    return "".join(html)


def _pages(html: str) -> fitz.Document:
    """A section or a room that doesn't fit in what is left of a page starts on the next one."""
    buffer, sheet = io.BytesIO(), fitz.paper_rect("a4")
    writer, page = fitz.DocumentWriter(buffer), sheet + (56, 50, -56, -56)
    device, left = writer.begin_page(sheet), fitz.Rect(page)
    for block in re.split(r"(?=<h2>)|(?<!</h2>)(?=<h3>)", html):
        story = fitz.Story(block, user_css=_LOOK)
        more, filled = story.place(left)
        if more and left.y0 > page.y0:
            writer.end_page()
            device, left = writer.begin_page(sheet), fitz.Rect(page)
            story.reset()
            more, filled = story.place(left)
        story.draw(device)
        while more:  # longer than a page
            writer.end_page()
            device = writer.begin_page(sheet)
            more, filled = story.place(page)
            story.draw(device)
        left = fitz.Rect(page.x0, fitz.Rect(filled).y1, page.x1, page.y1)
    writer.end_page()
    writer.close()
    return fitz.open("pdf", buffer.getvalue())


def _add_photos(doc: fitz.Document, photos: list[tuple[str, bytes]]) -> None:
    """Six to a page, each under the number the tables give it."""
    for index, (caption, content) in enumerate(photos):
        if index % 6 == 0:
            page = doc.new_page(width=595, height=842)
            page.insert_text((56, 50), "Photos", fontsize=12)
        left, top = 56 + (index % 2) * 250, 66 + (index % 6 // 2) * 246
        page.insert_image(fitz.Rect(left, top, left + 233, top + 210), stream=content)
        page.insert_htmlbox(fitz.Rect(left, top + 212, left + 233, top + 238), _text(caption),
                            css="* {font-family: sans-serif; font-size: 8pt;}")


def build(report: Inventory, entry: Optional[Inventory], photos: Mapping[str, bytes]) -> bytes:
    """`photos`: the pictures by id."""
    ordered = [(photo["id"], item) for item in report.items for photo in item.photos or [] if photo["id"] in photos]
    numbers = {photo_id: number for number, (photo_id, _) in enumerate(ordered, 1)}
    doc = _pages(_report_html(report, entry, numbers))
    _add_photos(doc, [(f"{numbers[photo_id]}. {word(item.category or '')[0]} - {word(item.name)[0]}", photos[photo_id])
                      for photo_id, item in ordered])
    for number, page in enumerate(doc, 1):
        page.insert_text((56, page.rect.height - 20), f"État des lieux - page {number} / {doc.page_count}",
                         fontsize=7.5, color=(0.4, 0.4, 0.4))
    return doc.tobytes(garbage=3, deflate=True)


def signed_copy(report: Inventory, signed: bytes) -> bytes:
    """The file both signed, then who signed it and what was asked for since."""
    manifest = report.manifest
    html = ["<h1>Signatures</h1>",
            *(f"<p><b>{_PARTY[entry['party']]} :</b> {_text(entry['display_name'])}, signé électroniquement le "
              f"{_moment(entry['signed_at'])}, avec un code envoyé par e-mail.</p>"
              for entry in manifest["signatures"]),
            f"<p>{escape(manifest['disclaimer'])}</p>",
            # Fixed width: the text font joins "ff", and a copied fingerprint would no longer match.
            "<p>Empreinte SHA-256 du document signé :</p>",
            *(f"<p style='font-family: monospace'>{manifest['document_hash'][i:i + 32]}</p>" for i in (0, 32)),
            f"<p>Identifiant :</p><p style='font-family: monospace'>{manifest['manifest_id']}</p>"]
    if report.additions:
        html.append("<h2>Compléments demandés par le locataire</h2>")
        for asked in report.additions:
            answer = {True: "Accepté par le bailleur", False: "Refusé par le bailleur"}.get(asked["accepted"], "Sans réponse")
            when = f" le {_moment(asked['answered_at'])}" if asked["answered_at"] else ""
            reason = f" : {_text(asked['reason'])}" if asked["reason"] else ""
            subject = " (chauffage)" if asked["heating"] else ""
            html.append(f"<p><b>Demandé le {_moment(asked['asked_at'])}{subject} :</b> {_text(asked['text'])}<br/>"
                        f"{answer}{when}{reason}</p>")
    with fitz.open(stream=signed, filetype="pdf") as doc:
        doc.insert_pdf(laid_out("".join(html)))
        return doc.tobytes(garbage=3, deflate=True)
