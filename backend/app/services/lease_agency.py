"""
What the official lease says when an agency lets the home for its owner: who the owner is,
the agency's card and guarantor, and part IX, the fees (loi 89-462 art. 5).
"""

from dataclasses import dataclass
from decimal import Decimal

from app.services.agency_rules import FEE_CAPS, INVENTORY_CAP
from app.services.lease_terms import NONE, LeaseTerms, euros, number


@dataclass(frozen=True)
class AgencyParty:
    """From the approved agency and its listing, never typed in the lease form."""

    name: str
    agent: str
    card_number: str
    card_issuer: str
    guarantor: str
    fee_zone: str
    fee: Decimal
    inventory_fee: Decimal


def owner_name(answers: dict) -> str:
    person = answers.get("landlord_kind", "personne_physique") == "personne_physique"
    return str(answers.get("owner_name" if person else "company_name") or "")


def problems(terms: LeaseTerms, agency: AgencyParty) -> list[str]:
    fees = ((agency.fee, terms.owner_fee, FEE_CAPS[agency.fee_zone], "Visites, dossier et bail"),
            (agency.inventory_fee, terms.owner_inventory_fee, INVENTORY_CAP, "État des lieux d'entrée"))
    size = Decimal(str(terms.surface))
    needed = [
        (not terms.owner_name and terms.landlord_kind == "personne_physique", "Indiquez le nom du propriétaire."),
        (not terms.agency_address, "Indiquez l'adresse de l'agence."),
        (not terms.mandate_held, "Confirmez que le propriétaire vous a donné par écrit le mandat de signer ce bail."),
    ]
    found = [message for wrong, message in needed if wrong]
    for tenant_pays, owner_pays, cap, label in fees:
        if owner_pays is None:
            found.append(f"{label} : indiquez les honoraires payés par le propriétaire (0 s'il n'y en a pas).")
        elif tenant_pays > Decimal(str(owner_pays)):
            found.append(f"{label} : le locataire paierait {euros(float(tenant_pays))}, plus que le propriétaire. "
                         "La loi l'interdit (loi 89, art. 5).")
        if tenant_pays > cap * size:
            found.append(f"{label} : les honoraires du locataire dépassent le plafond légal pour la surface "
                         "indiquée. Corrigez l'annonce ou la surface.")
    return found


def words(terms: LeaseTerms, agency: AgencyParty) -> dict[str, str]:
    """The blanks an agency fills, over those of `LeaseTerms.words`."""
    def fee(amount) -> str:
        return euros(float(amount)) + " TTC" if amount is not None else NONE

    return {
        "mandataire_designation": f"{agency.name}, {terms.agency_address}, agence immobilière, représentée par {agency.agent}",
        "carte_pro_garant": f"carte professionnelle n° {agency.card_number}, délivrée par {agency.card_issuer}, "
                            f"garant : {agency.guarantor}",
        "honoraires_plafond_dossier": number(float(FEE_CAPS[agency.fee_zone])),
        "honoraires_plafond_edl": number(float(INVENTORY_CAP)),
        "honoraires_bailleur_dossier": fee(terms.owner_fee),
        "honoraires_bailleur_edl": fee(terms.owner_inventory_fee),
        "honoraires_bailleur_autres": terms.owner_other_fees or NONE,
        "honoraires_locataire_dossier": fee(agency.fee),
        "honoraires_locataire_edl": fee(agency.inventory_fee),
        "signature_mandataire": f"représenté par son mandataire, {agency.name}",
    }
