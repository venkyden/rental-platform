"""What an agency's listing needs before it can go online."""

from datetime import date, timedelta
from decimal import Decimal
from types import SimpleNamespace

import pytest

from app.services.agency_rules import publish_problem


def _listing(**changes):
    return SimpleNamespace(**{"size_sqm": Decimal("20"), "agency_fee_zone": "tendue", "agency_fee": Decimal("201.80"),
                              "agency_inventory_fee": Decimal("60.60"), "charges": Decimal("40"),
                              "charges_mode": "provisions", "furnished": True, "is_colocation": False, **changes})


def _agency(status="approved", days=1):
    return SimpleNamespace(status=status, card_expires_on=date.today() + timedelta(days=days))


@pytest.mark.parametrize("listing,agency,problem", [
    (_listing(), _agency(), None),
    (_listing(), _agency(days=0), None),  # a card is good on its last day
    (_listing(agency_fee=Decimal(0), agency_inventory_fee=Decimal(0)), _agency(), None),
    (_listing(), None, "agency_not_approved"),
    (_listing(), _agency("pending"), "agency_not_approved"),
    (_listing(), _agency("refused"), "agency_not_approved"),
    (_listing(), _agency(days=-1), "agency_card_expired"),
    (_listing(agency_fee=None), _agency(), "agency_fees_missing"),
    (_listing(agency_inventory_fee=None), _agency(), "agency_fees_missing"),
    (_listing(agency_fee_zone=None), _agency(), "agency_fees_missing"),
    (_listing(agency_fee=Decimal("201.81")), _agency(), "agency_fees_over_cap"),
    (_listing(agency_inventory_fee=Decimal("60.61")), _agency(), "agency_fees_over_cap"),
    (_listing(agency_fee_zone="autre"), _agency(), "agency_fees_over_cap"),
    (_listing(size_sqm=None), _agency(), "agency_fees_over_cap"),
    (_listing(charges_mode=None), _agency(), "agency_charges_missing"),
    (_listing(charges_mode="reel"), _agency(), "agency_charges_not_monthly"),
    (_listing(charges_mode="reel", charges=None), _agency(), None),
    (_listing(charges_mode="forfait"), _agency(), None),
    (_listing(charges_mode="forfait", furnished=False), _agency(), "agency_charges_fixed_unfurnished"),
    (_listing(charges_mode="forfait", furnished=False, is_colocation=True), _agency(), None),
])
def test_publish_problem(listing, agency, problem):
    assert publish_problem(listing, agency) == problem
