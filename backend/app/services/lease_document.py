"""
The lease as one PDF: the official model filled in, its notes, the information notice
and the landlord's diagnostics. This file is what both parties read and sign.

PyMuPDF lays the text out because its fonts cover every alphabet our users' names use.
"""

import io
import re
from dataclasses import dataclass
from html import escape
from typing import Iterable, Mapping, Optional

import fitz

from app.services import lease_agency
from app.services.lease_agency import AgencyParty
from app.services.lease_legality import CONTROLS_RE
from app.services.lease_models import registry
from app.services.lease_rules import validate_lease_finalisation
from app.services.lease_terms import NONE, LeaseTerms, Parties

MAX_ANNEX_PAGES = 100
# In the order of point XI of the model.
ANNEXES = {
    "dpe": "Diagnostic de performance énergétique (DPE)",
    "plomb": "Constat de risque d'exposition au plomb",
    "amiante": "État mentionnant l'absence ou la présence d'amiante",
    "electricite_gaz": "État de l'installation intérieure d'électricité et de gaz",
    "erp": "État des risques (ERP)",
    "reglement": "Extrait du règlement de copropriété",
    "autorisation": "Autorisation préalable de mise en location",
}
_NOTICE = "Notice d'information"
_CSS = """
body { font-family: sans-serif; font-size: 9.5pt; line-height: 1.4; }
h1 { font-size: 14pt; } h2 { font-size: 11.5pt; margin-top: 12pt; } h3 { font-size: 10pt; }
p { margin: 0 0 5pt 0; } p.toc { margin: 0; font-size: 8.5pt; }
td, th { border: 0.5pt solid #888; padding: 3pt; font-size: 8.5pt; }
"""


class AnnexError(ValueError):
    """A diagnostic that can't be joined to the lease, with the reason in French."""


@dataclass
class LeaseFile:
    pdf: Optional[bytes]
    blocking: list[str]


def check_annex(content: bytes) -> None:
    _open_annex(content).close()


def _open_annex(content: bytes) -> fitz.Document:
    try:
        doc = fitz.open(stream=content, filetype="pdf")
        if doc.needs_pass:
            raise AnnexError("Ce PDF est protégé par un mot de passe : enregistrez-le sans mot de passe.")
        if not doc.page_count:
            raise AnnexError("Ce fichier n'est pas un PDF lisible.")
        if doc.page_count > MAX_ANNEX_PAGES:
            raise AnnexError(f"Ce PDF dépasse {MAX_ANNEX_PAGES} pages.")
        doc.bake()  # comments and form answers become part of the page
        return doc
    except AnnexError:
        raise
    except Exception as error:
        raise AnnexError("Ce fichier n'est pas un PDF lisible.") from error


def blocking_reasons(terms: LeaseTerms, annexes: Iterable[str], agency: Optional[AgencyParty] = None) -> list[str]:
    """What stops this lease, given the names of the diagnostics at hand."""
    rules = validate_lease_finalisation(
        lease_type=terms.lease_type, deposit=terms.deposit, monthly_rent_hc=terms.rent,
        furnished_items=terms.furnished_items, present_annexes={*annexes, "notice_information"},
        dpe_class=terms.dpe_class,
    )
    also = [
        (terms.built == "avant 1949", "plomb", "immeuble construit avant 1949"),
        (terms.old_wiring, "electricite_gaz", "installation de plus de 15 ans"),
    ]
    missing = [f"Annexe obligatoire manquante : {ANNEXES[key]} ({why})."
               for needed, key, why in also if needed and key not in annexes]
    return rules.blocking + missing + terms.problems() + (lease_agency.problems(terms, agency) if agency else [])


def _lines(terms: LeaseTerms, by_agency: bool) -> list[str]:
    """The model's lines, without the two "le cas échéant" parts that don't apply."""
    kept, in_fees = [], False
    for line in registry.load_fill_model(terms.lease_type).split("\n\n"):
        if line.startswith("## "):
            in_fees = line.startswith("## IX.") and not by_agency
            kept += [line, f"{NONE}."] if in_fees else [line]
        elif in_fees:
            continue  # agency fees: no one was paid to find the tenant
        elif line.startswith("Le cas échéant, Servitude") and not terms.main_residence_only:
            continue
        elif not line.startswith("<!--"):
            kept.append(line)
    return kept


def _lease_html(terms: LeaseTerms, parties: Parties, agency: Optional[AgencyParty]) -> str:
    words = terms.words(parties, by_agency=agency is not None)
    if agency:
        words |= lease_agency.words(terms, agency)

    def value(match) -> str:
        text = words.get(match[1], "" if match[1] == "signature_mandataire" else NONE)
        # A hidden control character would end the document there, and a word wider than
        # the line would run off the page.
        text = CONTROLS_RE.sub(" ", text)
        text = re.sub(r"(\S{40})(?=\S)", r"\1 ", text)
        return escape(text) if text == NONE else f"<b>{escape(text)}</b>"

    html = []
    for line in _lines(terms, agency is not None):
        marks, text = re.fullmatch(r"(#*) ?(.*)", line.strip(), re.S).groups()
        tag = f"h{len(marks)}" if marks else "p"
        html.append(f"<{tag}>{re.sub(r'{{(\w+)}}', value, escape(text))}</{tag}>")
    notes = re.sub(r"<!--.*?-->", "", registry.load_footnotes(terms.lease_type), flags=re.S).split("\n\n")
    html.append("<h2>Notes du modèle officiel</h2>")
    html += [f'<p class="toc">{escape(note.strip())}</p>' for note in notes if note.strip()]
    return "".join(html)


def _laid_out(html: str) -> fitz.Document:
    page, buffer = fitz.paper_rect("a4"), io.BytesIO()
    story, writer = fitz.Story(html, user_css=_CSS), fitz.DocumentWriter(buffer)
    more = True
    while more:
        device = writer.begin_page(page)
        more, _ = story.place(page + (56, 50, -56, -56))
        story.draw(device)
        writer.end_page()
    writer.close()
    return fitz.open("pdf", buffer.getvalue())


def build_lease_pdf(terms: LeaseTerms, parties: Parties, annexes: Mapping[str, bytes], *, draft: bool,
                    agency: Optional[AgencyParty] = None) -> LeaseFile:
    """A draft can be read at any time; the lease itself only once nothing blocks it."""
    blocking = blocking_reasons(terms, annexes, agency)
    if blocking and not draft:
        return LeaseFile(None, blocking)

    doc = _laid_out(_lease_html(terms, parties, agency))
    contents = [(1, "Contrat de location", 1), (1, _NOTICE, doc.page_count + 1)]
    doc.insert_pdf(_laid_out(re.sub(r"<!--.*?-->", "", registry.load_notice(), flags=re.S)))
    for key, label in ANNEXES.items():
        if key in annexes:
            contents.append((1, label, doc.page_count + 1))
            with _open_annex(annexes[key]) as annex:
                doc.insert_pdf(annex, links=False, annots=False, widgets=False)
    doc.set_toc(contents)
    for number, page in enumerate(doc, 1):
        page.wrap_contents()  # a diagnostic may leave its own drawing settings behind
        place, turn = page.derotation_matrix, page.rotation  # some diagnostics are landscape
        foot = fitz.Point(56, page.rect.height - 20) * place
        part = [label for _, label, first in contents if first <= number][-1]
        page.insert_text(foot, f"{part} - page {number} / {doc.page_count}", fontsize=7.5, color=(0.4, 0.4, 0.4),
                         rotate=turn)
        if draft:
            page.insert_text(fitz.Point(page.rect.width - 190, 34) * place, "PROJET", fontsize=26,
                             color=(0.8, 0.3, 0.2), rotate=turn)
    return LeaseFile(doc.tobytes(garbage=3, deflate=True), blocking)
