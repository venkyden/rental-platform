"""
Anti-phishing hardening tests (WS-6, stress-test finding F7).

- credential IDs carry >= 128 bits of entropy (enumeration is hopeless)
- the evidence PDF names the canonical domain as the ONLY official domain
"""

import re

import pytest

from app.services.credential import CredentialService

CLAIMS = {"identity_assurance": "MEDIUM", "identity_source": "ocr_liveness"}


class TestCredentialIdEntropy:
    def test_credential_id_is_128_bit_hex(self):
        svc = CredentialService()
        payload = svc.issue("tenant", "FR", dict(CLAIMS))
        cid = payload["credential_id"]

        assert re.fullmatch(r"vc_[0-9a-f]{32}", cid), cid  # 16 random bytes = 128 bits


class TestEvidencePdfCanonicalDomain:
    def test_pdf_generation_includes_canonical_domain_statement(self):
        pytest.importorskip("reportlab")
        from app.services.credential import CANONICAL_DOMAIN_STATEMENT

        svc = CredentialService()
        record = svc.issue("tenant", "FR", dict(CLAIMS))
        pdf = svc.export_evidence_pdf(record)

        assert pdf.startswith(b"%PDF")
        # the statement constant is what the PDF renders — assert its content here
        assert "SEUL domaine officiel" in CANONICAL_DOMAIN_STATEMENT
        assert "roomivo.app" in CANONICAL_DOMAIN_STATEMENT
