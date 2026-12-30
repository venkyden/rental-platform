"""
The move-in or move-out inventory as a PDF, in French: what the parties found, room by
room, with their photos. The first file is what both read and sign; the copy they keep
adds the signatures and what was asked for afterwards.
"""

from datetime import datetime
from html import escape
from typing import Mapping, Optional
from zoneinfo import ZoneInfo

import fitz

from app.models.inventory import Inventory, InventoryType, ItemCondition
from app.services.inventory_catalogue import word
from app.services.lease_agency import owner_name
from app.services.lease_document import _laid_out as laid_out
from app.services.official_lease import address_of

CONDITIONS = {
    ItemCondition.NEW: "Neuf", ItemCondition.GOOD: "Bon état", ItemCondition.FAIR: "État d'usage",
    ItemCondition.POOR: "Mauvais état", ItemCondition.DAMAGED: "Dégradé ou hors service",
    ItemCondition.MISSING: "Absent",
}
METERS = {"cold_water": "Eau froide", "hot_water": "Eau chaude", "electricity": "Électricité", "gas": "Gaz",
          "heat": "Chauffage"}
_PARTY = {"landlord": "Le bailleur", "tenant": "Le locataire"}


def _moment(iso: str) -> str:
    return datetime.fromisoformat(iso).astimezone(ZoneInfo("Europe/Paris")).strftime("%d/%m/%Y à %H:%M")


def _day(value) -> str:
    return f"{value[8:10]}/{value[5:7]}/{value[:4]}" if value else ""


def _table(head: list[str], rows: list[list[str]]) -> str:
    def line(cells, tag):
        return "<tr>" + "".join(f"<{tag}>{escape(str(cell))}</{tag}>" for cell in cells) + "</tr>"
    return f"<table>{line(head, 'th')}{''.join(line(row, 'td') for row in rows)}</table>"


def _state(item) -> str:
    if item is None:
        return "Non décrit"
    count = f" (quantité : {item.quantity})" if item.quantity is not None else ""
    return CONDITIONS.get(item.condition, "") + count


def _rooms_html(report: Inventory, before: Mapping, numbers: Mapping) -> str:
    leaving = bool(before)  # next to the move-in report, when there is one
    html, rooms = [], list(dict.fromkeys(item.category or "" for item in report.items))
    for room in rooms:
        rows = []
        for item in report.items:
            if (item.category or "") != room:
                continue
            seen = [numbers[photo["id"]] for photo in item.photos or [] if photo["id"] in numbers]
            notes = " ".join(filter(None, [item.notes, f"(photo {', '.join(map(str, seen))})" if seen else ""]))
            first = before.get(item.entry_item_id)
            entry = [f"{_state(first)}{' - ' + first.notes if first is not None and first.notes else ''}"] if leaving else []
            rows.append([word(item.name)[0], *entry, _state(item), notes])
        head = ["Élément", "À l'entrée", "À la sortie", "Observations"] if leaving else ["Élément", "État", "Observations"]
        html.append(f"<h3>{escape(word(room)[0])}</h3>{_table(head, rows)}")
    return "".join(html)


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
    kind = "sortie" if leaving else "entrée"
    html = [f"<h1>État des lieux de {kind}</h1>" if leaving else f"<h1>État des lieux d'{kind}</h1>",
            "<p>Établi entre les parties, dans les conditions de l'article 3-2 de la loi n° 89-462 du 6 juillet 1989 "
            "et du décret n° 2016-382 du 30 mars 2016.</p>",
            *(f"<p><b>{label} :</b> {escape(str(value or ''))}</p>" for label, value in facts)]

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
            [METERS[m["kind"]], m["number"],
             *then(known.get("meters", []), lambda old, m=m: old["kind"] == m["kind"] and old["number"] == m["number"],
                   lambda old: old["reading"]), m["reading"]] for m in details.get("meters", [])]))
    html.append("<h2>Clés et moyens d'accès</h2>")
    html.append(_table(["Clé, badge ou code", *extra, "Rendus" if leaving else "Remis"], [
        [k["what"], *then(known.get("keys", []), lambda old, k=k: old["what"] == k["what"], lambda old: old["count"]),
         k["count"]] for k in details.get("keys", [])]))
    html.append("<h2>État du logement, pièce par pièce</h2>")
    before = {item.id: item for item in entry.items} if entry else {}
    html.append(_rooms_html(report, before, numbers))
    if details.get("remarks"):
        html.append(f"<h2>Remarques</h2><p>{escape(details['remarks'])}</p>")
    if not leaving:
        html.append("<h2>Après la signature</h2><p>Le locataire peut demander au bailleur de compléter cet état des "
                    "lieux dans les 10 jours qui suivent son établissement et, pour le chauffage, pendant le premier "
                    "mois de la période de chauffe. En cas de refus, il peut saisir la commission départementale de "
                    "conciliation.</p>")
    return "".join(html)


def _add_photos(doc: fitz.Document, photos: list[tuple[str, bytes]]) -> None:
    """Six to a page, each under the number the tables give it."""
    for index, (caption, content) in enumerate(photos):
        if index % 6 == 0:
            page = doc.new_page(width=595, height=842)
            page.insert_text((56, 50), "Photos", fontsize=12)
        left, top = 56 + (index % 2) * 250, 66 + (index % 6 // 2) * 246
        page.insert_image(fitz.Rect(left, top, left + 233, top + 210), stream=content)
        page.insert_htmlbox(fitz.Rect(left, top + 212, left + 233, top + 238), escape(caption),
                            css="* {font-family: sans-serif; font-size: 8pt;}")


def build(report: Inventory, entry: Optional[Inventory], photos: Mapping[str, bytes]) -> bytes:
    """`photos`: the pictures by id."""
    ordered = [(photo["id"], item) for item in report.items for photo in item.photos or [] if photo["id"] in photos]
    numbers = {photo_id: number for number, (photo_id, _) in enumerate(ordered, 1)}
    doc = laid_out(_report_html(report, entry, numbers))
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
            *(f"<p><b>{_PARTY[entry['party']]} :</b> {escape(entry['display_name'])}, signé électroniquement le "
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
            reason = f" : {asked['reason']}" if asked["reason"] else ""
            subject = " (chauffage)" if asked["heating"] else ""
            html.append(f"<p><b>Demandé le {_moment(asked['asked_at'])}{subject} :</b> {escape(asked['text'])}<br/>"
                        f"{answer}{when}{escape(reason)}</p>")
    with fitz.open(stream=signed, filetype="pdf") as doc:
        doc.insert_pdf(laid_out("".join(html)))
        return doc.tobytes(garbage=3, deflate=True)
