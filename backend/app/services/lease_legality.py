"""
Lease legality red-line screen (DOSSIER §5.6) — uploaded-lease Path B.

A **deterministic, heuristic** screen over the uploaded lease text. It assigns one of
two acceptance tiers (DOSSIER §5.6):

- **VALIDATED** — passed every red-line check below.
- **ATTACHED / NOT LEGALITY-VERIFIED** — any check failed/uncertain, OR no text layer.

It is a *screen*, not legal advice. Its flags are shown to both people before they sign
(LU-6). One thing stops the signature: a wording on the fixed art. 4 list, kept in
`blocked`, until the file is replaced or a person confirms the sentence does not impose it. False-negatives (under-
flagging) are preferred to wrongly downgrading — ATTACHED is the safe default anyway.

Sources: loi n°89-462 du 6 juillet 1989 (art. 3-3 annexes, art. 4 clauses réputées non
écrites, art. 22 dépôt de garantie); décret n°2015-1437 (notice d'information). All
patterns are matched against fixed, hardcoded legal phrasing — never against DB/user
strings — so there is no ReDoS / injection surface.

AI extraction (Gemini) for amounts/clauses is a future enhancement; v1 is rule-based so
it is testable offline and does not over-claim.
"""

import re
import logging
import unicodedata
from dataclasses import dataclass, field

logger = logging.getLogger(__name__)

VALIDATED = "VALIDATED"
ATTACHED = "ATTACHED_NOT_LEGALITY_VERIFIED"

# Minimum extracted characters to consider the PDF to have a real text layer (LU-1).
_MIN_TEXT_CHARS = 200
# A lease with its notice is about 90,000 characters; the rest of a huge file isn't read.
_MAX_TEXT_CHARS = 400_000


CONTROLS_RE = re.compile(r"[\x00-\x1f\x7f-\x9f]+")  # printed as a space in a lease written by Roomivo
# A PDF viewer shows nothing, or a box, for these: "péna\x01lité" reads "pénalité".
_HIDDEN_IN_WORD_RE = re.compile(
    r"[^\W\d_][\x00-\x08\x0e-\x1f\x7f-\x9f\ue000-\uf8ff\U000f0000-\U0010ffff]+[^\W\d_]")
# Letters of French and of European names that don't break down into a-z and an accent.
_PLAIN = str.maketrans({"œ": "oe", "æ": "ae", "ß": "ss", "ø": "o", "ł": "l", "đ": "d", "ð": "d", "ı": "i"})
_UNITS = "μω"  # µg, Ω


class LegalityExtractError(Exception):
    """The PDF text could not be extracted (missing extractor or unreadable file).
    Distinct from a genuine 'no text layer' so we don't record a false 'scanned' verdict."""


@dataclass
class LegalityResult:
    status: str                       # VALIDATED | ATTACHED
    flags: list[str] = field(default_factory=list)   # machine codes (LU-*)
    notes: list[str] = field(default_factory=list)   # human-readable FR notes
    blocked: list[dict] = field(default_factory=list)  # wordings that stop the signature

    def as_dict(self) -> dict:
        return {"status": self.status, "flags": self.flags, "notes": self.notes, "blocked": self.blocked}


def _normalise(text: str) -> str:
    """The words as a reader sees them: lowercase a-z, no accents, no invisible characters,
    apostrophes as spaces and one space at a time (which also keeps the patterns fast)."""
    stripped = "".join(c for c in unicodedata.normalize("NFKD", text)
                       if c.isascii() or not unicodedata.category(c).startswith(("M", "Cf")))
    return re.sub(r"[\s\x00-\x1f\x7f-\x9f'’‘ʼ]+", " ", stripped).lower().translate(_PLAIN)


def has_disguised_word(text: str) -> bool:
    """Whether some letters aren't from the Latin alphabet, or something hides inside a word:
    it may read as French but wouldn't match any wording screened below."""
    return bool(_HIDDEN_IN_WORD_RE.search(text)) or any(
        c.isalpha() and not c.isascii() and c not in _UNITS for c in _normalise(text))


def extract_pdf_text(pdf_bytes: bytes) -> str:
    """
    Extract the embedded text layer (no OCR). Returns "" only when the PDF genuinely
    has no/empty text layer. A missing extractor or an unreadable/corrupt file raises
    LegalityExtractError — so the caller records an honest "could not analyse" flag
    instead of a false "scanned document" verdict, and a prod misconfig is loud.
    """
    try:
        import fitz  # PyMuPDF
    except ImportError as exc:
        logger.error("PyMuPDF (fitz) unavailable — lease legality screen cannot run")
        raise LegalityExtractError("extractor_unavailable") from exc
    try:
        with fitz.open(stream=pdf_bytes, filetype="pdf") as doc:
            return "\n".join(page.get_text() for page in doc)
    except Exception as exc:
        logger.exception("Lease PDF text extraction failed")
        raise LegalityExtractError("parse_failed") from exc


# ── French-law anchor (LU-5) ─────────────────────────────────────────────────
# A genuine French residential lease references loi 89 and/or core bail vocabulary.
_FR_ANCHORS = (
    "loi du 6 juillet 1989",
    "loi n 89-462",
    "89-462",
    "bailleur",
    "locataire",
    "depot de garantie",
)

# Explicit foreign governing-law signals → never VALIDATED (LU-5).
_FOREIGN_LAW = (
    "governing law",
    "submitted to the laws of",
)
# Whitespace-tolerant FR phrasing: real PDFs extract "Loi applicable: droit anglais",
# "régi par le droit belge", etc. with arbitrary spacing/newlines (substring matching
# on the fixed literal silently missed these).
_FOREIGN_LAW_RE = re.compile(
    r"(loi applicable\s*:?\s*droit|regi par le droit)\s+"
    r"(anglais|belge|suisse|luxembourgeois|allemand|espagnol|italien|etranger)"
)

# ── Mandatory annexes (LU-4) — loi 89 art. 3-3 + décret 2015-1437 ────────────
# code → (human note, accepted phrasings)
_MANDATORY_ANNEXES = {
    "dpe": ("Diagnostic de performance énergétique (DPE) absent ou non référencé",
            ("diagnostic de performance energetique", "dpe")),
    "erp": ("État des risques (ERP) absent ou non référencé",
            ("etat des risques", "erp", "ernmt", "errial")),
    "notice": ("Notice d'information (décret 2015-1437) absente ou non référencée",
               ("notice d information", "notice d'information")),
}

# ── Clauses réputées non écrites (LU-2) — loi 89 art. 4 ──────────────────────
# Conservative, high-precision phrasings. code → (human note, pattern). The notes say what the
# clause does and quote no letter of the article: nobody has confirmed the letters.
# Patterns are fixed legal phrasing (never DB/user input) → no ReDoS/injection surface.
# Several entries below are drawn from real-world leases seen in the wild.
_PROHIBITED_CLAUSES = {
    "art4_salaire": ("Loyer prélevé directement sur le salaire du locataire",
                     "prelevement automatique sur (le )?salaire"),
    "art4_penalite": ("Amende ou pénalité en cas d'infraction au bail ou au règlement",
                      "(penalite|amende)s? en cas d infraction"),
    "art4_quittance": ("Frais de quittance ou de relance à la charge du locataire",
                       "frais (de|d envoi|d edition|d expedition) (de )?(la )?(quittance|relance)"),
    "art4_recours": ("Le locataire ne pourrait plus mettre en cause le bailleur",
                     r"(locataires?|preneurs?) renonce(nt)? (\w+ )?a (tout|tous)( ses| les| leurs)? recours( \w+){0,4}"
                     r" (contre|envers|a l encontre)( du| de)?( le| son| leur)? (bailleur|proprietaire)"),
    "art4_clause_penale": ("Clause pénale ou majoration forfaitaire en cas de retard", "clauses? penales?"),
    "art4_astreinte": ("Astreinte journalière de retard", "astreinte par jour"),
    "art4_renonciation": ("Renonciation du locataire à certains de ses droits",
                          "le locataire renonce a (tout|tous|son|ses)"),
    "art4_renonciation_maintien": ("Renonciation au maintien dans les lieux",
                                   "renonc(e|iation) a tout maintien dans les lieux"),
    # Matches: "assurance (obligatoirement )? souscrite auprès de [bailleur/société/X]".
    "art4_assurance_imposee": ("Assureur imposé par le bailleur",
                               r"assurance\s+(obligatoirement\s+)?souscrit[e]?\s+aupr[eè]s\s+de"),
}

# LU-5 — a residential lease that opts OUT of the protective loi 89 regime. Largely
# ineffective for a principal residence (the protections are public-order), so its
# penalty / no-maintien clauses are typically réputées non écrites. Strong red flag.
# `d['’ ]application` tolerates the apostrophe (straight or curly) and the space form,
# since `_normalise` does not collapse apostrophes.
_EXCLUDES_LOI_89_RE = re.compile(
    r"(sorti|exclu)(e|es|s)? du champ d['’ ]application de la loi|"
    r"hors du champ d['’ ]application de la loi"
)

# LU-2 — clause résolutoire delay possibly outdated: the loi du 27 juillet 2023 reduced
# the commandement-de-payer delay from two months to **six weeks** for unpaid rent.
# Two patterns:
#   (a) canonical form: "deux mois ... commandement (de payer)"
#   (b) Roomivo-generated form: "infructueux pendant 2 mois" (number before keyword)
# Both are stale since 2023-07-27. Bounded quantifiers → no ReDoS.
_STALE_COMMANDEMENT_RE = re.compile(
    r"deux mois (apres|suivant)?\s*(un )?commandement"
    r"(?: de payer|[\s\S]{0,80}defaut de paiement)"
    r"|infructueux pendant 2 mois",
    re.IGNORECASE,
)

# LU-6 — bail mobilité IRL revision clause prohibited.
# A bail mobilité may not include an IRL (Indice de Référence des Loyers) rent-revision
# clause (loi ELAN art. 25-13 / loi 89 art. 25-12). Only checked when lease_type is known.
_MOBILITE_IRL_RE = re.compile(
    r"(revision|révision|actualisation)\s+(du\s+)?loyer\s+(base|selon|d.après|suivant)\s+l.?irl"
    r"|indice\s+de\s+référence\s+des\s+loyers",
    re.IGNORECASE,
)

# LU-7 — zone-tendue leases must cite both loyer de référence AND loyer de référence majoré
# (loi ALUR/ELAN Art. 140 + Arrêté préfectoral). We detect their presence heuristically.
_ZONE_TENDUE_REF_LOYER_RE = re.compile(
    r"loyer\s+de\s+référence\s+majoré|loyer\s+de\s+reference\s+majore",
    re.IGNORECASE,
)


# LU-4 — since 1 October 2026 (decree of 6 July 2026) every lease carries the clause that
# ends it for unpaid rent, charges or deposit, six weeks after an unanswered order to pay.
_TERMINATION_CLAUSE_RE = re.compile(r"(resili\w{1,10} de plein droit|clause resolutoire)[\s\S]{0,600}(six|6)( ?\(\w{1,10}\))? semaines")


def _figure_missing(amount, norm: str) -> bool:
    """Whether an amount agreed on Roomivo appears nowhere in the text ("1 080,00", "1080", "1.080")."""
    if not amount:
        return False
    whole, cents = f"{float(amount):.2f}".split(".")
    groups = f"{int(whole):,}".replace(",", r"[\s.]?")
    ending = r"(?:[.,]00?)?" if cents == "00" else rf"[.,]{cents}"
    return not re.search(rf"(?<![\d.,]){groups}{ending}(?![\d]|[.,]\d)", norm)


def forbidden_clauses(text: str) -> list[tuple[str, str]]:
    """(code, note) for each wording that loi 89 art. 4 deprives of effect."""
    norm = _normalise(text)
    return [(code, note) for code, (note, pattern) in _PROHIBITED_CLAUSES.items() if re.search(pattern, norm)]


# Shown to both people, never enough to stop the signature: the insurance wording is also found in
# lawful sentences ("souscrite auprès de l'assureur de son choix"), and article 4 doesn't clearly
# list the others.
_SHOWN_ONLY = {"art4_clause_penale", "art4_astreinte", "art4_renonciation", "art4_renonciation_maintien",
               "art4_assurance_imposee"}
# "sans frais de relance", "ne prévoit pas de frais de relance", "aucun frais de quittance": the
# negation must touch the wording. Anything less clear stops the signature and goes to a person.
_NEGATED_RE = re.compile(r"\b(aucune?|sans|pas de|ni)( autres?)? $")

_CONTEXT = 160  # enough to read "est réputée non écrite toute clause qui…" before the wording
MAX_PASSAGES = 20  # with a full list, only a corrected file can be signed: see lease_reviews


def blocking_passages(text: str) -> list[dict]:
    """The listed wordings that stop the signature, each with the passage where it was read.
    Every occurrence is listed, up to MAX_PASSAGES: a person who lifts the stop must have seen them all."""
    norm, found = _normalise(text), []
    for code, (note, pattern) in _PROHIBITED_CLAUSES.items():
        if code in _SHOWN_ONLY:
            continue
        for match in re.finditer(pattern, norm):
            start, end = match.span()
            if not _NEGATED_RE.search(norm[max(0, start - 60):start]):
                found.append({"code": code, "note": note, "passage": norm[max(0, start - _CONTEXT):end + _CONTEXT].strip()})
                if len(found) == MAX_PASSAGES:
                    return found
    return found


def is_blocked(legality: dict | None) -> bool:
    return bool((legality or {}).get("blocked")) and legality.get("review") != "lifted"


def screen_lease_text(text: str, lease_type: str | None = None, in_zone_tendue: bool = False,
                      amounts: dict | None = None) -> LegalityResult:
    """Run the deterministic red-line checks; return the tier + flags.

    Args:
        text: Extracted text layer from the lease PDF.
        lease_type: Optional lease type ("vide", "meuble", "mobilite", "etudiant"). When
            provided, type-specific checks are applied (e.g. IRL revision prohibition for
            bail mobilité).
        amounts: What was agreed on Roomivo, by name; each one must appear in the lease.
        in_zone_tendue: When True, checks that the lease cites both loyer de référence
            and loyer de référence majoré as required by loi ALUR/ELAN Art. 140.
    """
    if not text or len(text.strip()) < _MIN_TEXT_CHARS:
        return LegalityResult(
            status=ATTACHED,
            flags=["LU1_no_text_layer"],
            notes=["Document scanné sans couche de texte — vérification de légalité impossible."],
        )

    flags: list[str] = []
    notes: list[str] = []
    if len(text) > _MAX_TEXT_CHARS:
        flags.append("LU1_text_too_long")
        notes.append("Document trop long : seul le début a été analysé.")
    text = text[:_MAX_TEXT_CHARS]
    if has_disguised_word(text):
        flags.append("LU1_disguised_text")
        notes.append("Des caractères inhabituels empêchent de contrôler tout le texte.")
    norm = _normalise(text)

    # LU-5 — French-law lease?
    if not any(anchor in norm for anchor in _FR_ANCHORS):
        flags.append("LU5_not_french_law")
        notes.append("Le document ne référence pas le droit locatif français (loi du 6 juillet 1989).")
    if any(sig in norm for sig in _FOREIGN_LAW) or _FOREIGN_LAW_RE.search(norm):
        flags.append("LU5_foreign_governing_law")
        notes.append("Une clause de droit applicable étranger a été détectée.")

    # LU-5 — opts out of loi 89 (only meaningful if it actually references loi 89).
    if _EXCLUDES_LOI_89_RE.search(norm) and ("89-462" in norm or "6 juillet 1989" in norm):
        flags.append("LU5_excludes_loi_89")
        notes.append("Le bail se déclare exclu du champ d'application de la loi du 6 juillet 1989 — "
                     "régime protecteur potentiellement écarté à tort pour une résidence principale.")

    # LU-2 — clauses réputées non écrites (art. 4)
    for code, note in forbidden_clauses(text):
        flags.append(f"LU2_{code}")
        notes.append(f"Clause possiblement réputée non écrite — {note}.")

    # LU-2 — possibly outdated commandement-de-payer delay (loi 2023 → six semaines).
    if _STALE_COMMANDEMENT_RE.search(norm):
        flags.append("LU2_stale_commandement_delay")
        notes.append("Délai de commandement de payer de deux mois possiblement obsolete "
                     "(depuis la loi du 27 juillet 2023, le délai est de six semaines).")

    # LU-4 — mandatory annexes referenced
    for code, (note, phrasings) in _MANDATORY_ANNEXES.items():
        if not any(p in norm for p in phrasings):
            flags.append(f"LU4_missing_{code}")
            notes.append(note + ".")

    if not _TERMINATION_CLAUSE_RE.search(norm):
        flags.append("LU4_missing_termination_clause")
        notes.append("Clause résolutoire obligatoire non trouvée (depuis le 1er octobre 2026) : résiliation de plein "
                     "droit pour impayé, six semaines après un commandement de payer resté sans effet.")

    # LU-8 — the figures the tenant accepted on Roomivo
    for name, amount in (amounts or {}).items():
        if _figure_missing(amount, norm):
            flags.append("LU8_amount_differs")
            notes.append(f"{name} enregistré sur Roomivo ({float(amount):.2f} €) n'apparaît pas dans ce bail.")

    # LU-6 — bail mobilité: IRL revision clause prohibited (loi ELAN art. 25-13).
    if lease_type == "mobilite" and _MOBILITE_IRL_RE.search(norm):
        flags.append("LU6_mobilite_irl_revision_prohibited")
        notes.append(
            "Clause de révision à l'IRL détectée dans un bail mobilité — "
            "la révision du loyer est interdite en cours de bail mobilité (loi ELAN art. 25-13)."
        )

    # LU-7 — zone-tendue: bail must cite loyer de référence majoré (loi ALUR/ELAN Art. 140).
    if in_zone_tendue and not _ZONE_TENDUE_REF_LOYER_RE.search(norm):
        flags.append("LU7_zone_tendue_missing_ref_loyer")
        notes.append(
            "Ce bien est en zone d'encadrement des loyers mais le bail ne mentionne pas "
            "le loyer de référence majoré (loi ALUR/ELAN Art. 140 — obligatoire)."
        )

    status = VALIDATED if not flags else ATTACHED
    return LegalityResult(status=status, flags=flags, notes=notes, blocked=blocking_passages(text))


def screen_lease_pdf(
    pdf_bytes: bytes,
    lease_type: str | None = None,
    in_zone_tendue: bool = False,
    amounts: dict | None = None,
) -> LegalityResult:
    """
    Extract the text layer then screen it. An extraction failure (corrupt file or
    missing extractor) yields ATTACHED with an honest `LU1_extract_failed` flag —
    never a false "scanned document" verdict, and never VALIDATED.

    Args:
        pdf_bytes: Raw PDF bytes.
        lease_type: Optional — pass "mobilite" to enable IRL-revision detection.
        in_zone_tendue: Pass True when the property is in a rent-control zone to
            enable the ref-loyer citation check (LU-7).
    """
    try:
        text = extract_pdf_text(pdf_bytes)
    except LegalityExtractError:
        return LegalityResult(
            status=ATTACHED,
            flags=["LU1_extract_failed"],
            notes=["Le contenu du document n'a pas pu être analysé (fichier illisible ou corrompu)."],
        )
    return screen_lease_text(text, lease_type=lease_type, in_zone_tendue=in_zone_tendue, amounts=amounts)
