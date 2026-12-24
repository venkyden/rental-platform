"""Education loan letters: an approval is not money, and only the borrower's own, current letter counts."""
from datetime import date, timedelta

import pytest

from app.models.user import User
from app.services.education_loan import check_loan_letter
from tests.test_intl_identity import TestIntlFunds, _intl_client_for, _mock_user_id_verified

TODAY = date(2026, 12, 24)


def _letter(**changes):
    return {"beneficiary_name": "Mr Arjun Rameshkumar MEHTA", "issue_date": "2026-10-01",
            "validity_months": 6, "expiry_date": None, **changes}


@pytest.mark.parametrize("changes", [
    {},
    {"validity_months": None},                                  # six months unless the letter says otherwise
    {"expiry_date": "2026-12-24"},                              # last day still counts
    {"validity_months": "6"},
    {"issue_date": "2025-01-01", "expiry_date": "2027-01-01"},  # a printed end date wins
])
def test_current_letter_of_the_student_is_accepted(changes):
    refusal, valid_until = check_loan_letter(_letter(**changes), "Arjun Mehta", TODAY)
    assert refusal is None
    assert valid_until >= TODAY


@pytest.mark.parametrize("changes, expected", [
    ({"beneficiary_name": "Ramesh MEHTA"}, "name"),             # a parent, usually the co-borrower
    ({"beneficiary_name": None}, "name"),
    ({"issue_date": "2026-06-23"}, "expired"),
    ({"expiry_date": "2026-12-23"}, "expired"),
    ({"issue_date": None}, "date"),
    ({"issue_date": "June 2026"}, "date"),
    ({"issue_date": "2027-02-01"}, "date"),                     # not written yet
    ({"validity_months": "six"}, "date"),
    ({"validity_months": 240}, "date"),                         # the repayment term, misread
    ({"issue_date": "2024-01-01", "expiry_date": "2030-01-01"}, "expired"),
])
def test_other_letters_are_refused_with_a_reason(changes, expected):
    assert check_loan_letter(_letter(**changes), "Arjun Mehta", TODAY) == (expected, None)


def _post(user, kind="loan_approval", picked="loan_approval", **changes):
    import contextlib
    target_app, client = _intl_client_for(user)
    extraction = {"funds_amount": 33000.0, "funds_currency": "EUR", "coverage_period_months": 24,
                  "beneficiary_name": "Priya Sharma", "issue_date": date.today().isoformat(), **changes}
    with contextlib.ExitStack() as stack:
        for p in TestIntlFunds()._patches(extraction, kind):
            stack.enter_context(p)
        with client:
            response = client.post(
                "/verification/intl/funds",
                data={"document_type": picked, "funds_source": "sponsor", "monthly_rent": "700"},
                files={"file": ("s.jpg", b"x", "image/jpeg")},
            )
    target_app.dependency_overrides.clear()
    return response


def test_a_loan_is_never_turned_into_months_of_rent():
    user = _mock_user_id_verified()
    r = _post(user)
    assert r.status_code == 200, r.text
    assert r.json()["funds_band"] == "loan_approved"
    funds = user.income_data["funds_coverage"]
    assert funds["funds_band"] == "loan_approved"
    assert funds["funds_source"] == "self"
    assert funds["reference_rent"] is None


def test_a_loan_alone_is_not_solvency_and_stops_showing_when_it_expires():
    def tenant(valid_until):
        return User(income_verified=False, income_data={"funds_coverage": {
            "funds_band": "loan_approved", "document_type": "loan_approval",
            "assurance": "MEDIUM", "valid_until": valid_until}})

    current, expired = tenant(date.today().isoformat()), tenant((date.today() - timedelta(days=1)).isoformat())
    assert (current.funds_band, current.solvency_verified) == ("loan_approved", False)
    assert (expired.funds_band, expired.solvency_verified) == (None, False)


@pytest.mark.parametrize("kind, picked", [
    ("loan_approval", "bank_statement"),
    ("other", "loan_approval"),
    (None, "loan_approval"),
])
def test_the_document_must_be_what_the_student_picked(kind, picked):
    user = _mock_user_id_verified()
    assert _post(user, kind=kind, picked=picked).status_code == 422
    assert user.income_data is None


@pytest.mark.parametrize("changes", [
    {"beneficiary_name": "Anil Sharma"},
    {"funds_amount": float("inf")},
    {"issue_date": (date.today() - timedelta(days=400)).isoformat()},
])
def test_refused_letter_leaves_the_profile_untouched(changes):
    user = _mock_user_id_verified()
    assert _post(user, **changes).status_code == 422
    assert user.income_data is None


def test_loans_checked_before_this_rule_are_no_longer_shown():
    user = User(income_data={"funds_coverage": {
        "funds_band": "covers_12m_plus", "document_type": "loan_approval",
        "assurance": "MEDIUM", "reference_rent": 700, "funds_source": "sponsor"}})
    assert user.funds_band is None
    assert user.funds_band_rent is None
    assert user.funds_from_sponsor is False
