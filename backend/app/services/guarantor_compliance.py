"""
Pure, side-effect-free guarantee certificate rules (Visale, Garantme).
No DB access, no I/O — fully unit-testable.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date
from typing import Optional

from app.services.fr_2ddoc import _normalize, _strip_accents

# Visale prints one maximum rent, charges included, per area. The amounts change and
# depend on the person, so they are always read from the certificate, never kept here.
LIMIT_AREAS = ("ile_de_france", "large_city", "elsewhere")
_ILE_DE_FRANCE = ("75", "77", "78", "91", "92", "93", "94", "95")


@dataclass
class GuarantorCertData:
    cert_id: Optional[str]
    guaranteed_amount: Optional[float]
    validity_date: Optional[date]  # for Visale, the last day to sign the lease
    tenant_name: Optional[str]
    document_kind: Optional[str] = None  # "visale" | "garantme" | "other"
    rent_limits: dict[str, float] = field(default_factory=dict)


def name_overlap(on_certificate: Optional[str], account: Optional[str]) -> tuple[bool, float]:
    """Same person, whatever the word order, accents or missing middle names.

    Every word of the shorter name must be in the longer one: a shared surname alone
    must not match, because relatives and namesakes hold certificates too. The same
    letters split differently ("Venkata Ramaya", "Venkataramaya") are the same name.
    """
    a, b = _normalize(on_certificate or ""), _normalize(account or "")
    if not a or not b:
        return False, 0.0
    shorter = min(len(a), len(b))
    joined = ["".join(filter(str.isalnum, _strip_accents(n or ""))) for n in (on_certificate, account)]
    matched = a == b or joined[0] == joined[1] or (shorter >= 2 and (a <= b or b <= a))
    return matched, len(a & b) / shorter


def certificate_refusal(cert_type: str, cert: GuarantorCertData, account_name: Optional[str], today: date) -> Optional[str]:
    """Why this certificate is refused (a document_rules code), or None."""
    if cert.document_kind != cert_type:
        return "wrong_document"
    if not name_overlap(cert.tenant_name, account_name)[0]:
        return "name"
    if not cert.validity_date or (cert_type == "visale" and not cert.rent_limits):
        return "unreadable"  # without the last day (and Visale's limits) a landlord can't rely on it
    if cert.validity_date < today:
        return "expired_certificate"
    return None


def rent_within_limits(limits: Optional[dict], postal_code: Optional[str], rent: float) -> Optional[str]:
    """Does the certificate cover this rent, charges included? "yes", "no", "check" or None.

    "check": it depends on whether the home counts as a large urban area, which only
    visale.fr decides, so it is never guessed.
    """
    limits, postal_code = limits or {}, (postal_code or "").strip()
    if not limits or rent <= 0:
        return None
    if postal_code.startswith(_ILE_DE_FRANCE):
        areas = ("ile_de_france",)
    elif postal_code.startswith(("97", "98")):
        return "check"  # overseas has its own limits, not on these certificates
    else:
        areas = ("large_city", "elsewhere")
    values = [limits[a] for a in areas if a in limits]
    if len(values) < len(areas):
        return "check"
    if rent <= min(values):
        return "yes"
    return "no" if rent > max(values) else "check"
