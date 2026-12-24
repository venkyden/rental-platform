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
    {"issue_date": None, "expiry_date": "2026-12-24"},          # last day still counts
    {"issue_date": "2025-01-01", "expiry_date": "2027-01-01"},  # a printed end date wins
])
def test_current_letter_of_the_student_is_accepted(changes):
    assert check_loan_letter(_letter(**changes), "Arjun Mehta", TODAY) is None


@pytest.mark.parametrize("changes, expected", [
    ({"beneficiary_name": "Ramesh MEHTA"}, "name"),             # a parent, usually the co-borrower
    ({"beneficiary_name": None}, "name"),
    ({"issue_date": "2026-06-23"}, "expired"),
    ({"expiry_date": "2026-12-23"}, "expired"),
    ({"issue_date": None}, "date"),
    ({"issue_date": "June 2026"}, "date"),
    ({"validity_months": "six"}, None),                         # unreadable validity falls back to six months
])
def test_other_letters_are_refused_with_a_reason(changes, expected):
    assert check_loan_letter(_letter(**changes), "Arjun Mehta", TODAY) == expected


def _post(user, **changes):
    import contextlib
    target_app, client = _intl_client_for(user)
    extraction = {"funds_amount": 33000.0, "funds_currency": "EUR", "coverage_period_months": 24,
                  "beneficiary_name": "Priya Sharma", "issue_date": date.today().isoformat(), **changes}
    with contextlib.ExitStack() as stack:
        for p in TestIntlFunds()._patches(extraction):
            stack.enter_context(p)
        with client:
            response = client.post(
                "/verification/intl/funds",
                data={"document_type": "loan_approval", "funds_source": "sponsor", "monthly_rent": "700"},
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


@pytest.mark.parametrize("changes", [
    {"beneficiary_name": "Anil Sharma"},
    {"issue_date": (date.today() - timedelta(days=400)).isoformat()},
])
def test_refused_letter_leaves_the_profile_untouched(changes):
    user = _mock_user_id_verified()
    assert _post(user, **changes).status_code == 422
    assert user.income_data is None


def test_loans_checked_before_this_rule_lose_their_months_of_rent():
    user = User(income_data={"funds_coverage": {
        "funds_band": "covers_12m_plus", "document_type": "loan_approval",
        "assurance": "MEDIUM", "reference_rent": 700, "funds_source": "sponsor"}})
    assert user.funds_band == "loan_approved"
    assert user.funds_band_rent is None
    assert user.funds_from_sponsor is False
