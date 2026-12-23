"""
Relying-party UX / anti-amplification (WS-5, stress-test findings F5 + F4).

F5: an official-looking evidence document must state, prominently, what it does
NOT prove — a MEDIUM identity can be passed with a stolen ID, and property
control is a document check, not an ownership proof. Otherwise the credential
AMPLIFIES the deposit-theft scam it is meant to prevent.

F4 / DG-2 (non-gating stance): the candidate-listing surface must not expose the
assurance tier as a filterable/sortable field to landlords.
"""

from app.services.credential import (
    CredentialService,
    TRUST_DISCLOSURE_POINTS,
    TRUST_DISCLOSURE_TITLE,
    _evidence_claim_rows,
)

MEDIUM_CLAIMS = {"identity_assurance": "MEDIUM", "identity_source": "ocr_liveness"}


class TestEvidenceDisclosure:
    def test_disclosure_names_the_f5_attack_surface(self):
        joined = " ".join(TRUST_DISCLOSURE_POINTS).lower()
        assert "medium" in joined
        assert "usurpation" in joined                 # stolen-ID impersonation
        assert "n'atteste pas la propriété" in joined  # property control ≠ ownership
        assert "dépôt de garantie" in joined           # never pay a deposit on MEDIUM

    def test_evidence_pdf_renders_does_not_prove_block(self):
        import pytest
        pytest.importorskip("reportlab")
        svc = CredentialService()
        record = svc.issue("tenant", "FR", dict(MEDIUM_CLAIMS))
        pdf = svc.export_evidence_pdf(record)
        assert pdf.startswith(b"%PDF")
        assert TRUST_DISCLOSURE_TITLE == "Ce que ce document NE prouve PAS"

    def test_property_row_labels_control_as_non_ownership(self):
        rows = _evidence_claim_rows({
            "property_control_label": "Contrôle documentaire",
            "property_control_assurance": "MEDIUM",
        })
        prop = [r for r in rows if "bien" in r[0].lower()]
        assert prop, "property row missing"
        assert "n'atteste PAS la propriété" in prop[0][0]


class TestNonGatingStance:
    def test_application_list_does_not_expose_assurance_tier(self):
        """DG-2: landlords must not be able to filter/sort candidates by tier.
        The list-serialization must not surface an assurance field."""
        import inspect
        from app.routers import applications

        src = inspect.getsource(applications)
        # If a future change surfaces the assurance tier in the candidate-listing
        # router, it becomes filterable/sortable — the F4 nationality-filter risk.
        # This guard fails so that stance is a deliberate, reviewed decision.
        assert "identity_assurance" not in src, (
            "applications router exposes assurance tier — DG-2 non-gating stance requires "
            "it stay off the candidate-listing surface"
        )
