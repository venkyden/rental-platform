"""Unit tests for guarantor_compliance.py — pure functions, no I/O. All names and amounts are invented."""
from datetime import date

import pytest

from app.services.guarantor_compliance import GuarantorCertData, certificate_refusal, rent_within_limits

TODAY = date(2026, 6, 12)
LIMITS = {"ile_de_france": 900.0, "large_city": 700.0, "elsewhere": 500.0}


def _visale(**changes):
    return GuarantorCertData(**{
        "document_kind": "visale", "cert_id": "V0", "guaranteed_amount": None, "tenant_name": "Arjun Mehta",
        "validity_date": date(2027, 1, 1), "rent_limits": LIMITS, **changes})


def _refusal(cert, name="Arjun Mehta", kind="visale"):
    return certificate_refusal(kind, cert, name, TODAY)


def test_a_certificate_in_the_tenants_name_is_accepted():
    assert _refusal(_visale()) is None
    assert _refusal(_visale(validity_date=TODAY)) is None  # the last day still counts
    assert _refusal(_visale(cert_id=None)) is None
    assert _refusal(_visale(document_kind="garantme", rent_limits={}), kind="garantme") is None


def test_a_garantme_certificate_needs_a_last_day_too():
    # Without one it would never expire, and count as checked for good.
    undated = _visale(document_kind="garantme", validity_date=None, rent_limits={})
    assert _refusal(undated, kind="garantme") == "unreadable"


@pytest.mark.parametrize("changes, code", [
    ({"document_kind": "other"}, "wrong_document"),
    ({"document_kind": None}, "wrong_document"),
    ({"document_kind": "garantme"}, "wrong_document"),
    ({"validity_date": date(2026, 6, 11)}, "expired_certificate"),
    ({"validity_date": None}, "unreadable"),
    ({"rent_limits": {}}, "unreadable"),
])
def test_other_papers_are_refused_with_a_reason(changes, code):
    assert _refusal(_visale(**changes)) == code


@pytest.mark.parametrize("on_certificate, account", [
    ("Arjun MEHTA", "Arjun Rameshkumar Mehta"),   # middle name only on the account
    ("MEHTA Arjun", "Arjun Mehta"),               # surname first
    ("MEHTA Arjun", "Arjun Rameshkumar Mehta"),   # both
    ("Élodie Le-Goff", "Elodie LE GOFF"),         # accents and hyphens
    ("Suharto", "SUHARTO"),                       # one-word legal name
])
def test_same_person_written_differently_passes(on_certificate, account):
    assert _refusal(_visale(tenant_name=on_certificate), account) is None


@pytest.mark.parametrize("on_certificate, account", [
    ("Vikas MEHTA", "Arjun Mehta"),                          # same surname
    ("Vikas Kumar MEHTA", "Arjun Kumar Mehta"),              # surname and middle name shared
    ("MEHTA", "Arjun Mehta"),                                # surname alone proves nothing
    (None, "Arjun Mehta"),
    ("Arjun Mehta", ""),
])
def test_another_person_is_refused(on_certificate, account):
    assert _refusal(_visale(tenant_name=on_certificate), account) == "name"


@pytest.mark.parametrize("postal_code, rent, covered", [
    ("75011", 900, "yes"), ("93200", 900.5, "no"),
    ("44000", 500, "yes"), ("44000", 701, "no"),
    ("44000", 600, "check"),                  # depends on the size of the urban area
    ("97400", 300, "check"),                  # overseas limits aren't on the certificate
    (None, 400, "yes"), ("75011", 0, None),
])
def test_the_rent_is_compared_with_the_limit_for_the_area(postal_code, rent, covered):
    assert rent_within_limits(LIMITS, postal_code, rent) == covered


def test_missing_limits_are_never_guessed():
    assert rent_within_limits(None, "75011", 400) is None
    assert rent_within_limits({"elsewhere": 500.0}, "44000", 400) == "check"
    assert rent_within_limits({"elsewhere": 500.0}, "75011", 400) == "check"
