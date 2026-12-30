"""
What an agency's listing needs before students can see it: an approved agency with a
current card (loi Hoguet), its fees, shown and within the law (loi 89-462 art. 5), and how
the charges are paid (arrêté du 10 janvier 2017, art. 4).
"""

from datetime import date
from decimal import Decimal
from typing import Optional

# Highest fees a tenant may be charged, € per m² of living space, tax included (décret
# 2014-890, arrêté du 17 juillet 2025, in force since 1 January 2026). An order may raise
# them each 1 January. frontend/lib/agencyFees.ts holds the same figures.
FEE_CAPS = {"tres_tendue": Decimal("12.10"), "tendue": Decimal("10.09"), "autre": Decimal("8.07")}
INVENTORY_CAP = Decimal("3.03")

# Said on the lease pages.
PROBLEMS_FR = {
    "agency_not_approved": "Votre agence doit être validée avant de préparer ou de signer un bail.",
    "agency_card_expired": "La carte professionnelle de l'agence a expiré : envoyez la nouvelle sur "
                           "la page Vérifications.",
    "agency_fees_missing": "Indiquez d'abord les honoraires du locataire dans l'annonce.",
    "agency_fees_over_cap": "Les honoraires de l'annonce dépassent le plafond légal : corrigez l'annonce.",
    "agency_charges_missing": "Indiquez d'abord dans l'annonce comment les charges sont réglées.",
    "agency_charges_not_monthly": "Des charges payées au réel n'ont pas de montant mensuel : corrigez l'annonce.",
    "agency_charges_fixed_unfurnished": "Un forfait de charges n'est possible qu'en meublé ou en colocation : "
                                        "corrigez l'annonce.",
}


def is_agency(user) -> bool:
    """Switching to another role doesn't lift the rules: the account stays an agency's."""
    return user.role == "property_manager" or "property_manager" in (user.available_roles or [])


def fee_problem(listing) -> Optional[str]:
    if listing.agency_fee_zone is None or listing.agency_fee is None or listing.agency_inventory_fee is None:
        return "agency_fees_missing"
    size = Decimal(listing.size_sqm or 0)
    if (listing.agency_fee > FEE_CAPS[listing.agency_fee_zone] * size
            or listing.agency_inventory_fee > INVENTORY_CAP * size):
        return "agency_fees_over_cap"
    return None


def charges_problem(listing) -> Optional[str]:
    """The same limits as in the lease (services/lease_terms.py)."""
    if listing.charges_mode is None:
        return "agency_charges_missing"
    if listing.charges_mode == "reel" and listing.charges:
        return "agency_charges_not_monthly"
    if listing.charges_mode == "forfait" and not (listing.furnished or listing.is_colocation):
        return "agency_charges_fixed_unfurnished"
    return None


def advert_problem(listing) -> Optional[str]:
    return fee_problem(listing) or charges_problem(listing)


def card_problem(agency) -> Optional[str]:
    if agency is None or agency.status != "approved":
        return "agency_not_approved"
    if agency.card_expires_on < date.today():
        return "agency_card_expired"
    return None


def publish_problem(listing, agency) -> Optional[str]:
    """The reason this agency listing can't go online, as a code, or None."""
    return card_problem(agency) or advert_problem(listing)
