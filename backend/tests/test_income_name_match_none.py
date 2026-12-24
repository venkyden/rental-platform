"""
Regression: income verification 500'd with "'NoneType' object has no attribute
'lower'" when the account has no full_name (nullable — e.g. Google sign-in) or
the AI returns an explicit null employee_name. A missing name must be a
refusal, never a crash.
"""

import os
import sys
from datetime import date
from decimal import Decimal

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

os.environ.setdefault("SECRET_KEY", "mock-secret-key-for-test-purposes")
os.environ.setdefault("DATABASE_URL", "postgresql+asyncpg://mockuser:mockpass@localhost/mock_db")

import pytest

from app.services.employment import EmploymentData, employment_service


def _data(employee_name):
    return EmploymentData(
        employer_name="ACME SARL",
        employee_name=employee_name,
        gross_salary=Decimal("2500"),
        net_salary=Decimal("1950"),
        pay_period=date.today().strftime("%Y-%m"),
        employment_type="CDI",
        siret=None,
        job_title=None,
        confidence_score=0.9,
        document_kind="payslip",
    )


@pytest.mark.parametrize("on_document, account, refusal", [
    ("Jane Doe", None, "name"),
    (None, "Jane Doe", "name"),
    ("", "Jane Doe", "name"),
    ("Jane Doe", "Jane DOE", None),
])
def test_a_missing_name_is_refused_not_a_crash(on_document, account, refusal):
    assert employment_service._refusal(_data(on_document), account, "payslip") == refusal
