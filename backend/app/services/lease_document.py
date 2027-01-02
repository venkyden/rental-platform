"""
The lease as a PDF: the official model filled in, its notes, and the list of the files
that go with it. This file is what both parties read and sign. The information notice and
the landlord's diagnostics stay files of their own, bound to the lease by their fingerprint.

PyMuPDF lays the text out because its fonts cover every alphabet our users' names use.
"""

import io
import re
from dataclasses import dataclass
from html import escape
from functools import lru_cache
from typing import Iterable, Mapping, Optional

import fitz

from app.services import esign, lease_agency
from app.services.lease_agency import AgencyParty
from app.services.lease_legality import CONTROLS_RE
from app.services.lease_models import registry
from app.services.lease_rules import MANDATORY_ANNEXES, validate_lease_finalisation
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
NOTICE = "notice"
FILES = {NOTICE: "Notice d'information", **ANNEXES}  # all that can go with a lease
_CSS = """
body { font-family: sans-serif; font-size: 9.5pt; line-height: 1.4; }
h1 { font-size: 14pt; } h2 { font-size: 11.5pt; margin-top: 12pt; } h3 { font-size: 10pt; }
p { margin: 0 0 5pt 0; } p.toc { margin: 0; font-size: 8.5pt; }
td, th { border: 0.5pt solid #888; padding: 3pt; font-size: 8.5pt; }
"""
# The contract and the notice are long official texts: set closer, they stay easy to read.
_CLOSE = _CSS + """
body { font-size: 8.8pt; line-height: 1.25; } p { margin: 0 0 3.5pt 0; }
h2 { margin-top: 8pt; } p.toc { font-size: 7.8pt; }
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


def missing_reports(terms: LeaseTerms, annexes: Iterable[str]) -> list[str]:
    """The diagnostics the law asks for that are not there yet. They never hold up a lease
    (founder's decision, 2 January 2027): both parties see what is missing, and the landlord
    adds it when it arrives."""
    needed = {**MANDATORY_ANNEXES, "plomb": terms.built == "avant 1949", "electricite_gaz": terms.old_wiring}
    return [kind for kind in ANNEXES if needed.get(kind) and kind not in annexes]


def blocking_reasons(terms: LeaseTerms, agency: Optional[AgencyParty] = None) -> list[str]:
    """What stops this lease from being written."""
    rules = validate_lease_finalisation(
        lease_type=terms.lease_type, deposit=terms.deposit, monthly_rent_hc=terms.rent,
        furnished_items=terms.furnished_items, present_annexes=MANDATORY_ANNEXES,  # see missing_reports
        dpe_class=terms.dpe_class,
    )
    return rules.blocking + terms.problems() + (lease_agency.problems(terms, agency) if agency else [])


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


def _files_html(files: Mapping[str, bytes], missing: list[str]) -> str:
    """The files handed over with the lease. What is signed names each one exactly."""
    html = ["<h2>Fichiers joints au bail</h2>",
            "<p>Ces fichiers sont remis avec le bail, par voie électronique. L'empreinte (SHA-256) identifie chacun "
            "de façon unique.</p>"]
    for kind, label in FILES.items():
        if kind in files:
            with _open_annex(files[kind]) as doc:
                pages = f"{doc.page_count} page{'s' if doc.page_count > 1 else ''}"
            mark = esign.compute_document_hash(files[kind])
            html.append(f"<p><b>{escape(label)}</b>, {pages}</p>"
                        f"<p style='font-family: monospace; font-size: 7.5pt'>{mark[:32]} {mark[32:]}</p>")
    if missing:
        html.append(f"<p><b>Pas encore joints au jour de ce bail :</b> {escape(', '.join(ANNEXES[kind] for kind in missing))}. "
                    "Le bailleur doit les remettre au locataire.</p>")
    return "".join(html)


def _lease_html(terms: LeaseTerms, parties: Parties, files: Mapping[str, bytes], agency: Optional[AgencyParty]) -> str:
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
    html.append(_files_html(files, missing_reports(terms, files)))
    html.append("<h2>Notes du modèle officiel</h2>")
    html += [f'<p class="toc">{escape(note.strip())}</p>' for note in notes if note.strip()]
    return "".join(html)


def _laid_out(html: str, css: str = _CSS) -> fitz.Document:
    page, buffer = fitz.paper_rect("a4"), io.BytesIO()
    story, writer = fitz.Story(html, user_css=css), fitz.DocumentWriter(buffer)
    more = True
    while more:
        device = writer.begin_page(page)
        more, _ = story.place(page + (56, 50, -56, -56))
        story.draw(device)
        writer.end_page()
    writer.close()
    return fitz.open("pdf", buffer.getvalue())


def _numbered(doc: fitz.Document, name: str, draft: bool = False) -> bytes:
    for number, page in enumerate(doc, 1):
        page.insert_text((56, page.rect.height - 20), f"{name} - page {number} / {doc.page_count}", fontsize=7.5,
                         color=(0.4, 0.4, 0.4))
        if draft:
            page.insert_text((page.rect.width - 190, 34), "PROJET", fontsize=26, color=(0.8, 0.3, 0.2))
    return doc.tobytes(garbage=3, deflate=True)


@lru_cache(maxsize=1)
def notice_pdf() -> bytes:
    """The official information notice, word for word: the same file for every lease."""
    text = re.sub(r"<!--.*?-->", "", registry.load_notice(), flags=re.S)
    return _numbered(_laid_out(text, _CLOSE), FILES[NOTICE])


def build_lease_pdf(terms: LeaseTerms, parties: Parties, files: Mapping[str, bytes], *, draft: bool,
                    agency: Optional[AgencyParty] = None) -> LeaseFile:
    """A draft can be read at any time; the lease itself only once nothing blocks it."""
    blocking = blocking_reasons(terms, agency)
    if blocking and not draft:
        return LeaseFile(None, blocking)
    return LeaseFile(_numbered(_laid_out(_lease_html(terms, parties, files, agency), _CLOSE),
                               "Contrat de location", draft), blocking)
