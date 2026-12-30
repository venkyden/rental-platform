"""The official lease when an agency lets the home for its owner."""

from dataclasses import replace
from decimal import Decimal

import pytest

from app.services.lease_agency import AgencyParty, problems
from app.services.lease_document import build_lease_pdf
from tests.test_official_lease import ANNEXES, PARTIES, terms, text_of

AGENCY = AgencyParty(name="AGENCE EXEMPLE", agent="Priya Sharma", card_number="CPI 4401 2026 000 000 001",
                     card_issuer="CCI Nantes St-Nazaire", guarantor="Garant Exemple, Paris", fee_zone="tendue",
                     fee=Decimal("200"), inventory_fee=Decimal("60"))
FILLED = dict(owner_name="Anil Sharma", agency_address="2 rue de Test, 44000 Nantes", mandate_held=True,
              owner_fee=200, owner_inventory_fee=60)


def test_a_complete_agency_lease_has_nothing_against_it():
    assert problems(terms(**FILLED), AGENCY) == []


@pytest.mark.parametrize("change,said", [
    ({"owner_name": ""}, "nom du propriétaire"),
    ({"agency_address": ""}, "adresse de l'agence"),
    ({"mandate_held": False}, "mandat"),
    ({"owner_fee": None}, "honoraires payés par le propriétaire"),
    ({"owner_fee": 199.99}, "plus que le propriétaire"),
    ({"owner_inventory_fee": 0}, "plus que le propriétaire"),
    ({"surface": 19}, "plafond légal"),
])
def test_what_the_law_needs(change, said):
    found = problems(terms(**{**FILLED, **change}), AGENCY)
    assert found and all(said in problem for problem in found)
    assert build_lease_pdf(terms(**{**FILLED, **change}), PARTIES, ANNEXES, draft=False, agency=AGENCY).pdf is None


def test_no_fees_at_all_is_fine():
    free = replace(AGENCY, fee=Decimal(0), inventory_fee=Decimal(0))
    assert problems(terms(**{**FILLED, "owner_fee": 0, "owner_inventory_fee": 0}), free) == []


def test_the_owner_may_be_a_company_and_every_blank_of_part_nine_is_filled():
    text = text_of(build_lease_pdf(terms(**{**FILLED, "owner_name": "", "landlord_kind": "sci_familiale", "company_name": "SCI Exemple"}),
                                   PARTIES, ANNEXES, draft=False, agency=AGENCY).pdf)
    assert "SCI Exemple, 3 quai de la Fosse" in text and "SCI Exemple, représentée par" not in text
    fees = text[text.index("IX. Le cas échéant, Honoraires"):text.index("X. Autres conditions")]
    assert "10,09 €/m2" in fees and "3,03 €/m2" in fees and fees.count("200,00 € TTC") == 2 and fees.count("60,00 € TTC") == 2


def test_a_private_landlord_cannot_slip_agency_words_in():
    text = text_of(build_lease_pdf(terms(**FILLED), PARTIES, ANNEXES, draft=False).pdf)
    assert "Anil Sharma" not in text and "2 rue de Test" not in text
