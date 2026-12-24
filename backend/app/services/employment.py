"""
Employment Verification Service
Real implementation for French payslip (bulletin de paie) verification.
Uses AI for OCR and data extraction, with validation rules.
"""

import hashlib
import logging
import asyncio
import json
from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal
from typing import Optional
from app.core.config import settings
from app.services import document_rules
from app.services.french_government_api import french_gov_service
from app.services.guarantor_compliance import LIMIT_AREAS, GuarantorCertData, name_overlap
from app.core.cache import OCR_CACHE_TTL_SECONDS, cache

logger = logging.getLogger(__name__)

# Optional AI imports
try:
    from google import genai
    from google.genai import types

    GEMINI_AVAILABLE = True
except ImportError:
    genai = None
    GEMINI_AVAILABLE = False


@dataclass
class EmploymentData:
    """Extracted employment data from documents"""

    employer_name: str
    employee_name: str
    gross_salary: Decimal
    net_salary: Decimal
    pay_period: str  # "2026-01" format
    employment_type: str  # "CDI", "CDD", "interim"
    siret: Optional[str] = None
    job_title: Optional[str] = None
    start_date: Optional[date] = None
    confidence_score: float = 0.0
    document_kind: Optional[str] = None  # what the document really is (DOCUMENT_KINDS)


class EmploymentVerificationService:
    """
    Employment verification service for French rental applications.

    Supports:
    - French payslips (bulletin de paie)
    - Employment contracts (contrat de travail)
    - Tax returns (avis d'imposition)

    Uses Claude AI for OCR and data extraction.
    """

    def __init__(self):
        self.ai_client = None

        from app.core.config import settings

        if GEMINI_AVAILABLE and settings.GEMINI_API_KEY:
            self.ai_client = genai.Client(api_key=settings.GEMINI_API_KEY)

    async def verify_payslip(self, file_content: bytes, file_type: str, expected_name: str) -> dict:
        """Alias for verify_document to maintain backward compatibility with tests."""
        return await self.verify_document(file_content, file_type, expected_name, document_type="payslip")

    def _get_file_hash(self, file_content: bytes) -> str:
        """Generate a SHA-256 hash of the file content."""
        return hashlib.sha256(file_content).hexdigest()

    async def verify_document(
        self, file_content: bytes, file_type: str, expected_name: str, document_type: str = "payslip"
    ) -> dict:
        """
        Check a tenant's paper against the type they picked and their name.

        Returns "refusal", a code from document_rules, or None when the document passes.
        """
        file_hash = self._get_file_hash(file_content)
        cached_extraction = None

        # Short-lived OCR cache (Redis, 10 min): spares a second Gemini call on
        # a retried upload. Never persisted: the extraction holds PII.
        cache_key = f"ocr:payslip:{file_hash}"
        data = await cache.get(cache_key)
        if data:
            logger.info("Payslip OCR cache hit")
            cached_extraction = EmploymentData(
                employer_name=data.get("employer_name", "Unknown"),
                employee_name=data.get("employee_name", "Unknown"),
                gross_salary=Decimal(str(data.get("gross_salary", 0))),
                net_salary=Decimal(str(data.get("net_salary", 0))),
                pay_period=data.get("pay_period", ""),
                employment_type=data.get("employment_type") or "Unknown",
                siret=data.get("siret"),
                job_title=data.get("job_title"),
                confidence_score=data.get("confidence_score", 1.0),
                document_kind=data.get("document_kind"),
            )

        # Extract data using AI if not cached
        if cached_extraction:
            extracted_data = cached_extraction
        else:
            extracted_data = await self._extract_document_data(file_content, file_type)
            
            if extracted_data:
                await cache.set(cache_key, {
                    "employer_name": extracted_data.employer_name,
                    "employee_name": extracted_data.employee_name,
                    "gross_salary": float(extracted_data.gross_salary),
                    "net_salary": float(extracted_data.net_salary),
                    "pay_period": extracted_data.pay_period,
                    "employment_type": extracted_data.employment_type,
                    "siret": extracted_data.siret,
                    "job_title": extracted_data.job_title,
                    "confidence_score": float(extracted_data.confidence_score),
                    "document_kind": extracted_data.document_kind,
                }, ttl=OCR_CACHE_TTL_SECONDS)

        if not extracted_data:
            return {"verified": False, "status": "rejected", "refusal": "unavailable", "data": None}

        refusal = self._refusal(extracted_data, expected_name, document_type)
        if not refusal and document_type == "payslip" and extracted_data.siret:
            # A definite no refuses. An outage doesn't: it isn't the tenant's fault.
            register = await french_gov_service.verify_siret(extracted_data.siret)
            if register.get("reason") in ("invalid", "not_found"):
                refusal = "employer"

        return {
            "verified": refusal is None,
            "status": "rejected" if refusal else "verified",
            "refusal": refusal,
            "data": {
                "employer": extracted_data.employer_name,
                "employee_name": extracted_data.employee_name,
                "net_salary": float(extracted_data.net_salary),
                "gross_salary": float(extracted_data.gross_salary),
                "employment_type": extracted_data.employment_type,
                "pay_period": extracted_data.pay_period,
                "job_title": extracted_data.job_title,
                "siret": extracted_data.siret,
                "confidence_score": float(extracted_data.confidence_score),
            },
        }

    async def _extract_document_data(
        self, file_content: bytes, file_type: str
    ) -> Optional[EmploymentData]:
        """Extract data from document using AI OCR with retry and model fallback"""

        if not self.ai_client:
            # No AI client available — cannot extract data
            return None

        from app.core.gemini_quota import check_quota
        await check_quota()

        models_to_try = settings.GEMINI_MODEL_CANDIDATES
        max_retries = 2

        # Prepare image for Gemini Vision
        document_part = types.Part.from_bytes(
            data=file_content,
            mime_type=file_type,
        )

        # The picked type is left out on purpose: naming it would invite the reader to agree.
        prompt = f"""Read this document and return the following information in JSON format:

{{
    "document_kind": "one of: {", ".join(document_rules.DOCUMENT_KINDS)}",
    "employer_name": "Company/University/Organization name",
    "employee_name": "Full name of the person the document is about",
    "gross_salary": 0.00,
    "net_salary": 0.00,
    "pay_period": "YYYY-MM, for a payslip",
    "employment_type": "CDI/CDD/Student/Freelance/interim",
    "siret": "Employer's SIRET number if visible, or null",
    "job_title": "Job title or academic program if visible",
    "confidence_score": 0.0 to 1.0
}}

Important Context:
- document_kind: what the document really is, judged from its content; "other" if unsure.
- A bank details slip (Relevé d'Identité Bancaire, RIB) is "bank_details".
- A school registration letter or student card is "enrolment_proof". A scholarship notice (CROUS) is "scholarship_notice".
- A Kbis extract, SIRENE notice or URSSAF certificate is "company_registration". A Visale or Garantme certificate is "guarantee_certificate".
- If this is a payslip, extract 'Salaire brut' (gross) and 'Net à payer' (net).
- For any other document that states income or money available, put that amount in 'net_salary' (tax notice: revenu fiscal de référence; scholarship: amount awarded; bank document: balance).
- If the document states no such amount, 'net_salary' and 'gross_salary' must be 0.00. Never guess an amount.

Return ONLY the JSON, no explanation."""

        last_error = None
        for model_name in models_to_try:
            for attempt in range(max_retries + 1):
                try:
                    response = self.ai_client.models.generate_content(
                        model=model_name,
                        contents=[document_part, prompt],
                        config=types.GenerateContentConfig(
                            response_mime_type="application/json",
                        ),
                    )

                    json_text = response.text
                    data = json.loads(json_text)

                    return EmploymentData(
                        employer_name=data.get("employer_name", "Unknown"),
                        employee_name=data.get("employee_name", "Unknown"),
                        gross_salary=Decimal(str(data.get("gross_salary") if data.get("gross_salary") is not None else 0)),
                        net_salary=Decimal(str(data.get("net_salary") if data.get("net_salary") is not None else 0)),
                        pay_period=data.get("pay_period", ""),
                        employment_type=data.get("employment_type") or "Unknown",
                        siret=data.get("siret"),
                        job_title=data.get("job_title"),
                        confidence_score=float(data.get("confidence_score") or 0),
                        document_kind=data.get("document_kind"),
                    )

                except Exception as e:
                    last_error = e
                    error_str = str(e)
                    if "503" in error_str or "UNAVAILABLE" in error_str or "429" in error_str:
                        wait_time = (attempt + 1) * 2
                        logger.warning(f"Model {model_name} unavailable (attempt {attempt+1}/{max_retries+1}), retrying in {wait_time}s...")
                        await asyncio.sleep(wait_time)
                        continue
                    elif "404" in error_str or "NOT_FOUND" in error_str:
                        logger.warning(f"Model {model_name} not found, trying next model...")
                        break
                    else:
                        logger.error(f"AI extraction failed: {e}", exc_info=True)
                        return None

        logger.error(f"All AI models failed for employment extraction. Last error: {last_error}")
        return None

    def _refusal(self, data: EmploymentData, expected_name: Optional[str], document_type: str) -> Optional[str]:
        """The first reason to refuse this document, most useful to the tenant first."""
        if data.document_kind == "bank_details":
            return "bank_details"  # a landlord may not ask for one before the lease is signed
        if not document_rules.kind_matches(document_type, data.document_kind):
            return "wrong_document"
        if data.confidence_score < 0.7:
            return "unreadable"
        if not name_overlap(data.employee_name, expected_name)[0]:
            return "name"
        if document_rules.proves_income(document_type) and not (
            document_rules.positive_amount(data.net_salary) or document_rules.positive_amount(data.gross_salary)
        ):
            return "no_amount"
        if document_type == "payslip" and not self._is_recent_payslip(data.pay_period):
            return "old_payslip"
        return None

    def _is_recent_payslip(self, pay_period: str) -> bool:
        """Check if payslip is from last 3 months"""
        try:
            payslip_date = datetime.strptime(pay_period, "%Y-%m")
            months_ago = (datetime.now().year - payslip_date.year) * 12 + (
                datetime.now().month - payslip_date.month
            )
            return 0 <= months_ago <= 3
        except:
            return False

    async def extract_guarantor_cert(
        self,
        file_content: bytes,
        file_type: str,
    ):
        """Extract certificate fields from a Visale or Garantme guarantee document.

        Returns a GuarantorCertData or None on failure. Intentionally separate from
        the employment extraction path — guarantee certs are not employment documents.
        """
        if not GEMINI_AVAILABLE or not self.ai_client:
            logger.warning("Gemini not available; cannot extract guarantor certificate")
            return None

        document_part = types.Part.from_bytes(data=file_content, mime_type=file_type)

        prompt = """Read this document, which may be a French rent guarantee certificate.
Return ONLY valid JSON with these exact keys:
{
  "document_kind": "visale" | "garantme" | "other",
  "cert_id": "certificate or visa number visible on the document, or null",
  "tenant_name": "full name of the guaranteed tenant, or null",
  "validity_date": "YYYY-MM-DD or null",
  "guaranteed_amount": number or null,
  "rent_limits": {"ile_de_france": number or null, "large_city": number or null, "elsewhere": number or null}
}
Rules:
- document_kind: what the document really is, judged from its content. "visale" only for a certified Visale visa (visa certifié Visale, Action Logement), not a request, a guide or an email. "garantme" only for a Garantme certificate. "other" if unsure.
- validity_date: the last day of validity, or the last day to sign the lease. Never the issue date.
- rent_limits: for Visale, the maximum monthly rent printed for each area: Île-de-France, urban areas of more than 100,000 people ("large_city"), and the rest of France ("elsewhere").
- Return null for anything not printed on the document. Never guess."""

        models_to_try = settings.GEMINI_MODEL_CANDIDATES
        for model_name in models_to_try:
            for attempt in range(2):
                try:
                    response = self.ai_client.models.generate_content(
                        model=model_name,
                        contents=[document_part, prompt],
                        config=types.GenerateContentConfig(
                            response_mime_type="application/json",
                        ),
                    )
                    data = json.loads(response.text)

                    validity_date = None
                    raw_date = data.get("validity_date")
                    if raw_date:
                        try:
                            from datetime import date as _date
                            validity_date = _date.fromisoformat(raw_date)
                        except (ValueError, TypeError):
                            pass

                    limits = data.get("rent_limits") or {}
                    return GuarantorCertData(
                        document_kind=data.get("document_kind"),
                        cert_id=data.get("cert_id") or None,
                        guaranteed_amount=document_rules.positive_amount(data.get("guaranteed_amount")),
                        validity_date=validity_date,
                        tenant_name=data.get("tenant_name") or None,
                        rent_limits={
                            area: amount for area in LIMIT_AREAS
                            if (amount := document_rules.positive_amount(limits.get(area)))
                        },
                    )
                except Exception as e:
                    error_str = str(e)
                    if "503" in error_str or "UNAVAILABLE" in error_str or "429" in error_str:
                        import asyncio as _aio
                        await _aio.sleep((attempt + 1) * 2)
                        continue
                    elif "404" in error_str or "NOT_FOUND" in error_str:
                        break
                    else:
                        logger.error(f"Guarantor cert extraction failed: {e}", exc_info=True)
                        return None

        logger.error("All AI models failed for guarantor cert extraction")
        return None

    def calculate_income_ratio(
        self, net_salary: Decimal, monthly_rent: Decimal
    ) -> dict:
        """
        Calculate rent-to-income ratio for French rental applications.
        French standard: rent should be max 33% of net income.
        """
        if net_salary <= 0:
            return {
                "ratio": 0,
                "meets_standard": False,
                "recommendation": "Income verification required",
            }

        ratio = float(monthly_rent / net_salary)
        meets_standard = ratio <= 0.33

        return {
            "ratio": round(ratio, 2),
            "percentage": f"{ratio * 100:.0f}%",
            "meets_standard": meets_standard,
            "french_standard": "33%",
            "recommendation": (
                "Meets French rental standard"
                if meets_standard
                else "Exceeds recommended 33% ratio"
            ),
        }


# Global instance
employment_service = EmploymentVerificationService()
