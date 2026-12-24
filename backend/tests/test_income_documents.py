"""The document decides what an income upload proves, not the type the tenant picked."""
import io
from datetime import date
from decimal import Decimal
from unittest.mock import AsyncMock, patch

import pytest

from app.services import employment as employment_module
from app.services.employment import EmploymentData, employment_service
from tests.conftest import make_mock_user
from tests.test_verification_fixes import make_client

THIS_MONTH = date.today().strftime("%Y-%m")
FUNDS = {"funds_band": "covers_6m", "assurance": "MEDIUM", "reference_rent": 700}


def _paper(kind="payslip", **changes):
    fields = dict(
        document_kind=kind, employer_name="Exemple SARL", employee_name="Arjun MEHTA",
        gross_salary=Decimal("2400"), net_salary=Decimal("1900"), pay_period=THIS_MONTH,
        employment_type="CDD", siret=None, job_title=None, confidence_score=0.95,
    )
    fields.update(changes)
    return EmploymentData(**fields)


def _upload(paper, picked, name="Arjun Mehta", registry=None, prior=None):
    user = make_mock_user("tenant")
    user.full_name, user.income_verified, user.income_status, user.income_data = name, False, "unverified", prior
    cache = AsyncMock()
    cache.get.return_value = None
    with patch.object(employment_module, "cache", cache), \
         patch("app.routers.verification._check_upload_rate_limit", new=AsyncMock()), \
         patch.object(employment_service, "_extract_document_data", AsyncMock(return_value=paper)), \
         patch.object(employment_module.french_gov_service, "verify_siret", AsyncMock(return_value=registry or {})):
        response = make_client(user).post(
            "/verification/income/upload",
            files={"file": ("doc.pdf", io.BytesIO(b"pdf"), "application/pdf")},
            data={"document_type": picked},
        )
    return user, response


def _code(response):
    assert response.status_code == 422, response.text
    return response.json()["detail"]["code"]


def test_a_school_letter_records_the_situation_and_no_income():
    letter = _paper("enrolment_proof", net_salary=Decimal(0), gross_salary=Decimal(0), pay_period="")
    user, r = _upload(letter, "student_id", prior={"funds_coverage": FUNDS})
    assert r.status_code == 200, r.text
    assert r.json()["verified"] is False and r.json()["situation"] == "student"
    assert user.income_verified is False and user.income_status == "unverified"
    assert user.income_data["situation"]["kind"] == "student"
    assert user.income_data["funds_coverage"] == FUNDS


def test_a_company_registration_is_not_income_either():
    user, r = _upload(_paper("company_registration", net_salary=Decimal(0)), "kbis")
    assert r.status_code == 200, r.text
    assert user.income_verified is False
    assert user.income_data["situation"]["kind"] == "self_employed"


def test_income_keeps_earlier_results_and_stores_nothing_personal():
    situation = {"kind": "student", "checked_at": "2026-12-01"}
    user, r = _upload(_paper(), "payslip", prior={"funds_coverage": FUNDS, "situation": situation})
    assert r.status_code == 200, r.text
    assert user.income_verified is True
    assert user.income_data["funds_coverage"] == FUNDS and user.income_data["situation"] == situation
    for private in ("MEHTA", "Mehta", "1900", "2400", "Exemple"):
        assert private not in str(user.income_data)


@pytest.mark.parametrize("paper, picked, code", [
    (_paper("enrolment_proof"), "payslip", "wrong_document"),
    (_paper("payslip"), "student_id", "wrong_document"),
    (_paper("identity_document"), "scholarship", "wrong_document"),
    (_paper(None), "payslip", "wrong_document"),
    (_paper("bank_details"), "bank_statement", "bank_details"),
    (_paper(employee_name="Vikas Mehta"), "payslip", "name"),            # a relative
    (_paper(employee_name="Mehta"), "payslip", "name"),                  # surname alone
    (_paper(net_salary=Decimal(0), gross_salary=Decimal(0)), "payslip", "no_amount"),
    (_paper("scholarship_notice", net_salary=Decimal(0), gross_salary=Decimal(0)), "scholarship", "no_amount"),
    (_paper(pay_period="2025-01"), "payslip", "old_payslip"),
    (_paper(confidence_score=0.4), "payslip", "unreadable"),
    (None, "payslip", "unavailable"),
])
def test_a_refusal_says_what_was_wrong(paper, picked, code):
    user, r = _upload(paper, picked)
    assert _code(r) == code
    assert user.income_data is None and user.income_verified is False


@pytest.mark.parametrize("picked, code", [
    ("visale_certificate", "guarantee"), ("garantme_certificate", "guarantee"), ("anything", "unknown_type"),
])
def test_types_that_are_not_income_are_refused_before_reading(picked, code):
    assert _code(_upload(_paper(), picked)[1]) == code


def test_middle_names_and_word_order_do_not_matter():
    assert _upload(_paper(employee_name="MEHTA Arjun Rameshkumar"), "payslip")[1].status_code == 200


# 73282932000074 is a valid SIRET; La Poste's 35600000000048 breaks the usual checksum by design.
@pytest.mark.parametrize("siret", ["732 829 320 00074", "35600000000048"])
def test_a_genuine_company_number_is_accepted(siret):
    r = _upload(_paper(siret=siret), "payslip", registry={"valid": True, "company_name": "Exemple"})[1]
    assert r.status_code == 200, r.text


def test_an_unknown_company_is_refused_but_a_register_outage_is_not():
    for reason in ("not_found", "invalid"):
        unknown = {"valid": False, "reason": reason}
        assert _code(_upload(_paper(siret="73282932000074"), "payslip", registry=unknown)[1]) == "employer"
    down = {"valid": False, "reason": "unavailable"}
    assert _upload(_paper(siret="73282932000074"), "payslip", registry=down)[1].status_code == 200


# --- Papers from abroad --------------------------------------------------------

def _abroad(path, extraction, data):
    from app.services.fx_normalise import FXResult
    user = make_mock_user("tenant")
    user.full_name, user.identity_verified, user.income_verified, user.income_data = "Priya Sharma", True, False, None
    reader = "_ai_extract_intl_income" if path == "solvency" else "_ai_extract_intl_funds"
    fx = FXResult(eur_amount=900.0, currency="EUR", rate=1.0, margin_applied=0.0, fx_source="eur", fx_margin_label="")
    with patch("app.routers.verification._check_upload_rate_limit", new=AsyncMock()), \
         patch(f"app.routers.verification.{reader}", new=AsyncMock(return_value=extraction)), \
         patch("app.services.fx_normalise.convert_to_eur", new=AsyncMock(return_value=fx)):
        return user, make_client(user).post(
            f"/verification/intl/{path}", data=data, files={"file": ("d.jpg", io.BytesIO(b"x"), "image/jpeg")})


def _foreign_income(**changes):
    return {"income_amount": 900, "income_currency": "EUR", "income_period": "monthly",
            "employee_name": "Priya Sharma", "document_type": "payslip", **changes}


@pytest.mark.parametrize("changes, code", [
    ({"employee_name": "Anil Sharma"}, "name"),
    ({"employee_name": None}, "name"),
    ({"document_type": "other"}, "not_income"),
    ({"income_amount": 0}, "no_amount"),
    ({"income_amount": "lots"}, "no_amount"),
])
def test_foreign_income_must_be_an_income_paper_in_the_tenants_name(changes, code):
    user, r = _abroad("solvency", _foreign_income(**changes), {"monthly_rent": "300"})
    assert _code(r) == code
    assert user.income_verified is False


def test_foreign_income_in_the_tenants_name_is_accepted():
    assert _abroad("solvency", _foreign_income(), {"monthly_rent": "300"})[1].status_code == 200


def _funds(kind, holder, source):
    extraction = {"document_kind": kind, "funds_amount": 9000, "funds_currency": "EUR",
                  "coverage_period_months": None, "beneficiary_name": holder}
    return _abroad("funds", extraction, {"document_type": kind, "funds_source": source, "monthly_rent": "600"})[1]


def test_own_savings_must_be_in_the_tenants_name():
    assert _code(_funds("bank_statement", "Anil Sharma", "self")) == "name"
    assert _code(_funds("scholarship_letter", "Anil Sharma", "sponsor")) == "name"
    assert _code(_funds("sponsorship_letter", "Anil Sharma", "sponsor")) == "name"
    assert _funds("bank_statement", "Anil Sharma", "sponsor").status_code == 200  # a sponsor's own account


@pytest.mark.parametrize("siret", ["1234567890123", "7328293200007X"])
async def test_a_malformed_company_number_is_a_definite_no(siret):
    from app.services.french_government_api import french_gov_service
    assert (await french_gov_service.verify_siret(siret))["reason"] == "invalid"
