"""
Between a listing and the official lease: what the form starts from, what the listing
already says, and the finished file.
"""

from typing import Iterable, Mapping, Optional

from app.models.property import Property
from app.services.lease_agency import AgencyParty
from app.services.lease_document import LeaseFile, blocking_reasons, build_lease_pdf
from app.services.lease_rules import FURNISHED_REQUIRED_ITEMS, max_deposit
from app.services.lease_terms import LeaseTerms, Parties, euros
from app.services.walkthrough_catalogue import bedroom_count, furnished_gaps

_BUILT = ((1948, "avant 1949"), (1974, "de 1949 à 1974"), (1989, "de 1975 à 1989"), (2005, "de 1989 à 2005"))


def address_of(home: Property) -> str:
    street = ", ".join(part for part in (home.address_line1, home.address_line2) if part)
    return f"{street}, {home.postal_code} {home.city}"


def answers_from_listing(home: Property) -> dict:
    """What the landlord already told us, so the form doesn't ask again."""
    rent, charges = float(home.monthly_rent or 0), float(home.charges or 0)
    if home.charges_included:
        rent = max(0, round(rent - charges, 2))
    lease_type = "meuble" if home.furnished else "vide"
    cap = max_deposit(lease_type, rent)
    known = {
        "lease_type": lease_type,
        "rent": rent,
        "charges": charges,
        "charges_mode": home.charges_mode or "provisions",
        "deposit": min(float(home.deposit), cap) if home.deposit is not None else cap,
        "surface": float(home.size_sqm) if home.size_sqm else None,
        "rooms": home.rooms_count,
        "dpe_class": home.dpe_rating,
        "built": next((label for last, label in _BUILT if home.construction_year <= last), "depuis 2005")
        if home.construction_year else None,
        "furnished_items": _items_confirmed(home) if home.furnished else [],
        "previous_rent": float(home.previous_tenant_rent) if home.previous_tenant_rent else None,
    }
    if home.loyer_reference and home.loyer_reference_majore:
        known |= {"reference_rent_applies": True, "reference_rent": float(home.loyer_reference),
                  "reference_rent_max": float(home.loyer_reference_majore),
                  "supplement_reason": home.complement_de_loyer_justification or ""}
    return {name: value for name, value in known.items() if value is not None}


def _items_confirmed(home: Property) -> list[str]:
    gaps = furnished_gaps(home.walkthrough_answers, bedroom_count(home.room_details))
    return [item for item in FURNISHED_REQUIRED_ITEMS if item not in gaps["missing"] + gaps["unanswered"]]


def against_listing(terms: LeaseTerms, home: Property) -> list[str]:
    """Where the lease and the listing can't both be true."""
    found = []
    if home.dpe_rating and terms.dpe_class != home.dpe_rating:
        found.append(f"L'annonce indique la classe énergie {home.dpe_rating}. Corrigez l'annonce ou le bail.")
    last = float(home.previous_tenant_rent) if home.previous_tenant_rent else None
    if terms.dpe_class in "FG" and last and terms.previous_rent is None and terms.rent > last:
        found.append(f"L'annonce indique un loyer précédent de {euros(last)} : un logement classé "
                     f"{terms.dpe_class} ne peut pas être reloué plus cher (loi 89, art. 17).")
    if terms.lease_type != "vide":
        gaps = furnished_gaps(home.walkthrough_answers, bedroom_count(home.room_details))
        if gaps["missing"]:
            items = " ; ".join(FURNISHED_REQUIRED_ITEMS[key] for key in gaps["missing"])
            found.append(f"Vous avez indiqué dans l'annonce que ces éléments manquent ou ne marchent pas : {items}. "
                         "Mettez l'annonce à jour ou choisissez un bail non meublé.")
    return found


def reasons_against(terms: LeaseTerms, home: Property, annexes: Iterable[str],
                    agency: Optional[AgencyParty] = None) -> list[str]:
    return blocking_reasons(terms, annexes, agency) + against_listing(terms, home)


def write(terms: LeaseTerms, home: Property, landlord: str, tenant: str,
          annexes: Mapping[str, bytes], *, draft: bool, agency: Optional[AgencyParty] = None) -> LeaseFile:
    against = against_listing(terms, home)
    if against and not draft:
        return LeaseFile(None, blocking_reasons(terms, annexes, agency) + against)
    return build_lease_pdf(terms, Parties(landlord, tenant, address_of(home)), annexes, draft=draft, agency=agency)
