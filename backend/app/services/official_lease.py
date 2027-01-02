"""
Between a listing and the official lease: what the form starts from, what the listing
already says, and the finished file.
"""

from typing import Mapping, Optional

from app.core.timeutils import utcnow
from app.models.property import Property
from app.services.ademe_dpe import DPEResult
from app.services.lease_agency import AgencyParty
from app.services.lease_document import LeaseFile, blocking_reasons, build_lease_pdf
from app.services.lease_rules import FURNISHED_REQUIRED_ITEMS, max_deposit
from app.services.lease_terms import LeaseTerms, Parties, euros
from app.services.listing_closure import room_is_taken
from app.services.walkthrough_catalogue import bedroom_count, furnished_gaps

_BUILT = ((1948, "avant 1949"), (1974, "de 1949 à 1974"), (1989, "de 1975 à 1989"), (2005, "de 1989 à 2005"))


def address_of(home: Property) -> str:
    street = ", ".join(part for part in (home.address_line1, home.address_line2) if part)
    return f"{street}, {home.postal_code} {home.city}"


def built_period(year: Optional[int]) -> Optional[str]:
    return next((label for last, label in _BUILT if year <= last), "depuis 2005") if year else None


def let_by_room(home: Property) -> bool:
    return bool(home.is_colocation and home.room_details)


def rooms_to_let(home: Property, current: Optional[int] = None) -> list[dict]:
    """For a home let by the room: what the listing says of each room a lease can be for."""
    if not let_by_room(home):
        return []
    numbers = range(1, len(home.room_details) + 1)
    free = [n for n in numbers if n == current or not room_is_taken(home.room_details[n - 1])]
    return [_room_answers(home, n) for n in free or numbers]


def _room_answers(home: Property, number: int) -> dict:
    room = home.room_details[number - 1]
    surface = room.get("surface") or room.get("surface_sqm") or room.get("size_sqm")
    return {"room": number, "room_surface": float(surface) if surface else None,
            **_start(room.get("available_from")), **_money(home, room.get("monthly_rent") or home.monthly_rent)}


def _start(day) -> dict:
    """The date the listing gives, unless it is past: the lease can't start then."""
    day = str(day or "")
    return {"start_date": day} if day >= utcnow().date().isoformat() else {}


def _money(home: Property, asked) -> dict:
    """Rent, charges and deposit. When the listing gives one price with the charges in it and
    not their share, only the landlord can split it: `listed_total` tells the form to ask."""
    rent, charges = float(asked or 0), float(home.charges or 0)
    deposit = float(home.deposit) if home.deposit is not None else None
    if home.charges_included and not charges:
        return {"listed_total": rent, "deposit": deposit}
    if home.charges_included:
        rent = max(0, round(rent - charges, 2))
    cap = max_deposit("meuble" if home.furnished else "vide", rent)
    return {"rent": rent, "charges": charges, "deposit": cap if deposit is None else min(deposit, cap)}


def answers_from_listing(home: Property) -> dict:
    """What the landlord already told us, so the form doesn't ask again."""
    rooms = rooms_to_let(home)
    if len(rooms) == 1:
        asked = rooms[0]
    else:  # with several free rooms, the landlord first says which one
        asked = {} if rooms else {**_start(home.available_from), **_money(home, home.monthly_rent)}
    # A price with everything in it is a fixed amount, where the law allows one.
    fixed = "listed_total" in _money(home, 0) and (home.furnished or rooms)
    known = {
        **asked,
        "lease_type": "meuble" if home.furnished else "vide",
        "charges_mode": home.charges_mode or ("forfait" if fixed else "provisions"),
        "building": {"house": "individuel", "apartment": "collectif", "studio": "collectif"}.get(home.property_type),
        "surface": float(home.size_sqm) if home.size_sqm else None,
        "rooms": home.rooms_count,
        "dpe_class": home.dpe_rating,
        "built": built_period(home.construction_year),
        "furnished_items": _items_confirmed(home) if home.furnished else [],
        "previous_rent": float(home.previous_tenant_rent) if home.previous_tenant_rent else None,
    }
    if home.owner and not home.by_agency:  # an agency names its client in the lease form
        known |= {"landlord_kind": home.owner["kind"], "company_name": home.owner.get("company_name")}
    if home.loyer_reference and home.loyer_reference_majore:
        known |= {"reference_rent_applies": True, "reference_rent": float(home.loyer_reference),
                  "reference_rent_max": float(home.loyer_reference_majore),
                  "supplement_reason": home.complement_de_loyer_justification or ""}
    return {name: value for name, value in known.items() if value is not None}


def answers_from_register(found: DPEResult) -> dict:
    """What the public energy register says of the home, in the words of the lease."""
    known = {
        "building": {"maison": "individuel", "appartement": "collectif"}.get(found.building_type),
        "heating": found.heating if found.heating in ("individuel", "collectif") else None,
        "hot_water": {"individuel": "individuelle", "collectif": "collective"}.get(found.hot_water),
        "built": built_period(found.construction_year),
        "surface": found.surface,
        "dpe_class": found.energy_class,
    }
    return {name: value for name, value in known.items() if value is not None}


def _items_confirmed(home: Property) -> list[str]:
    gaps = furnished_gaps(home.walkthrough_answers, bedroom_count(home.room_details))
    return [item for item in FURNISHED_REQUIRED_ITEMS if item not in gaps["missing"] + gaps["unanswered"]]


def against_listing(terms: LeaseTerms, home: Property) -> list[str]:
    """Where the lease and the listing can't both be true."""
    found = []
    if let_by_room(home) and not (terms.room and terms.room <= len(home.room_details)):
        found.append("L'annonce loue ce logement à la chambre : indiquez quelle chambre est louée.")
    if home.charges_included and not terms.charges:
        found.append("L'annonce indique un loyer charges comprises : indiquez la part des charges, en provision ou au forfait.")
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


def reasons_against(terms: LeaseTerms, home: Property, agency: Optional[AgencyParty] = None) -> list[str]:
    return blocking_reasons(terms, agency) + against_listing(terms, home)


def write(terms: LeaseTerms, home: Property, landlord: str, tenant: str,
          files: Mapping[str, bytes], *, draft: bool, agency: Optional[AgencyParty] = None) -> LeaseFile:
    against = against_listing(terms, home)
    if against and not draft:
        return LeaseFile(None, blocking_reasons(terms, agency) + against)
    return build_lease_pdf(terms, Parties(landlord, tenant, address_of(home)), files, draft=draft, agency=agency)
