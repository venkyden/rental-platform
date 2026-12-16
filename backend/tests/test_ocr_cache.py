"""OCR result cache: short-lived, in Redis, never in the database.

The cache used to be the document_extractions table: full name, ID number,
expiry, employer and salary in plain JSONB, keyed by file hash, with no owner,
no expiry and no erasure path. It now lives in the Redis cache for 10 minutes,
long enough to spare a second Gemini call when someone retries an upload.

The extractor is mocked; these assert the cache contract itself.
"""

import uuid
from decimal import Decimal
from unittest.mock import AsyncMock, patch

import pytest

from app.services import employment as employment_module
from app.services import identity as identity_module
from app.services.employment import EmploymentData, employment_service
from app.services.identity import IdentityData, identity_service

OCR_TTL_MAX = 600


class _FakeCache:
    def __init__(self):
        self.store, self.ttls = {}, {}

    async def get(self, key):
        return self.store.get(key)

    async def set(self, key, value, ttl=300):
        self.store[key], self.ttls[key] = value, ttl
        return True


@pytest.fixture
def fake_cache(monkeypatch):
    fake = _FakeCache()
    monkeypatch.setattr(employment_module, "cache", fake)
    monkeypatch.setattr(identity_module, "cache", fake)
    return fake


def _payslip_data(**overrides) -> EmploymentData:
    base = dict(
        employer_name="ACME SARL", employee_name="Test User",
        gross_salary=Decimal("3000.00"), net_salary=Decimal("2400.00"),
        pay_period="2026-06", employment_type="CDI",
        siret=None,  # keep the external SIRET registry out of these tests
        job_title="Engineer", confidence_score=0.99,
    )
    base.update(overrides)
    return EmploymentData(**base)


def _id_data() -> IdentityData:
    return IdentityData(
        full_name="Test User", document_number="X1234567", expiry_date="2030-01-01",
        document_type="passport", is_identity_document=True, has_face_photo=True,
        confidence_score=0.99,
    )


async def _payslip(content, extractor):
    with patch.object(employment_service, "_extract_document_data", extractor):
        return await employment_service.verify_payslip(
            file_content=content, file_type="text/plain", expected_name="Test User"
        )


async def test_miss_extracts_once_and_caches_briefly(fake_cache):
    extractor = AsyncMock(return_value=_payslip_data())
    await _payslip(b"payslip-" + uuid.uuid4().bytes, extractor)

    assert extractor.await_count == 1
    [key] = fake_cache.store
    assert key.startswith("ocr:payslip:")
    assert 0 < fake_cache.ttls[key] <= OCR_TTL_MAX
    assert fake_cache.store[key]["employer_name"] == "ACME SARL"


async def test_hit_does_not_reinvoke_extractor(fake_cache):
    content = b"payslip-" + uuid.uuid4().bytes
    result1 = await _payslip(content, AsyncMock(return_value=_payslip_data()))

    second = AsyncMock(return_value=_payslip_data(employer_name="SHOULD-NOT-BE-USED"))
    result2 = await _payslip(content, second)

    assert second.await_count == 0
    assert result2["status"] == result1["status"]
    assert result2["data"]["employer"] == "ACME SARL"


async def test_distinct_content_is_a_separate_entry(fake_cache):
    extractor = AsyncMock(return_value=_payslip_data())
    await _payslip(b"a-" + uuid.uuid4().bytes, extractor)
    await _payslip(b"b-" + uuid.uuid4().bytes, extractor)
    assert extractor.await_count == 2
    assert len(fake_cache.store) == 2


async def test_identity_and_payslip_never_share_an_entry(fake_cache):
    content = b"same-bytes-" + uuid.uuid4().bytes
    await _payslip(content, AsyncMock(return_value=_payslip_data()))
    id_extractor = AsyncMock(return_value=_id_data())
    with patch.object(identity_service, "_extract_document_data", id_extractor):
        await identity_service.verify_document(content, "image/jpeg", "Test User", "passport")

    assert id_extractor.await_count == 1  # not served the payslip entry
    assert {k.split(":")[1] for k in fake_cache.store} == {"payslip", "identity"}
    assert all(t <= OCR_TTL_MAX for t in fake_cache.ttls.values())


async def test_null_employment_type_does_not_crash_validation(fake_cache):
    """Regression: the AI can emit JSON null for employment_type; .upper() used to 500."""
    result = await _payslip(b"p-" + uuid.uuid4().bytes, AsyncMock(return_value=_payslip_data(employment_type=None)))
    assert result["status"] in {"verified", "pending_review", "rejected"}
    stable = next(c for c in result["validation_checks"] if c["name"] == "stable_employment")
    assert stable["passed"] is False


def test_no_extraction_table_left_in_the_schema():
    from app.core.database import Base
    import app.models  # noqa: F401 — register every model
    assert "document_extractions" not in Base.metadata.tables
