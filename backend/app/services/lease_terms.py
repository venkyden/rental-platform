"""
What a landlord fills in for a lease, and the words it puts in the official model.

The answers are facts, amounts and choices. There is no free clause: "Autres conditions
particulières" always reads "Néant" (loi du 31 décembre 1971).
"""

from dataclasses import dataclass
from datetime import date
from typing import Annotated, List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.services.lease_legality import CONTROLS_RE, forbidden_clauses, has_disguised_word
from app.services.lease_rules import FURNISHED_REQUIRED_ITEMS

NONE = "Sans objet"
_MONTHS = ("janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre",
           "novembre", "décembre")
Text = Annotated[str, Field(max_length=500)]
Money = Annotated[float, Field(ge=0, le=100_000, allow_inf_nan=False)]
Class = Literal["A", "B", "C", "D", "E", "F", "G"]


@dataclass(frozen=True)
class Parties:
    """Taken from the checked accounts and the listing, never typed in the form."""

    landlord: str
    tenant: str
    address: str


class LeaseTerms(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    lease_type: Literal["vide", "meuble", "etudiant"]
    start_date: date
    landlord_address: Annotated[str, Field(min_length=5, max_length=500)]
    landlord_kind: Literal["personne_physique", "sci_familiale", "personne_morale"]
    company_name: Text = ""
    # Only when an agency lets the home for its owner; `lease_agency` says what must be filled in.
    owner_name: Text = ""
    agency_address: Text = ""
    mandate_held: bool = False
    owner_fee: Optional[Money] = None
    owner_inventory_fee: Optional[Money] = None
    owner_other_fees: Text = ""
    # Only when the home is let by the room: this lease is then for one of them.
    room: Optional[Annotated[int, Field(ge=1, le=50)]] = None
    room_surface: Optional[Annotated[float, Field(gt=0, le=2000, allow_inf_nan=False)]] = None
    shared_rooms: Text = ""
    # The home
    address_details: Text = ""  # building, floor, door
    fiscal_id: Annotated[str, Field(pattern=r"^(\d{2}|2[AB])\d{10}$")]
    building: Literal["collectif", "individuel"]
    ownership: Literal["copropriete", "mono"]
    built: Literal["avant 1949", "de 1949 à 1974", "de 1975 à 1989", "de 1989 à 2005", "depuis 2005"]
    surface: Annotated[float, Field(gt=0, le=2000, allow_inf_nan=False)]
    rooms: Annotated[int, Field(ge=1, le=50)]
    other_parts: Text = ""
    equipment: Text = ""
    heating: Literal["individuel", "collectif"]
    heating_split: Text = ""
    hot_water: Literal["individuelle", "collective"]
    hot_water_split: Text = ""
    dpe_class: Class
    energy_cost: Annotated[str, Field(min_length=1, max_length=100)]
    energy_year: Annotated[str, Field(min_length=4, max_length=50)]
    main_residence_only: bool = False
    private_areas: Text = ""
    shared_areas: Text = ""
    telecoms: Text = ""
    old_wiring: bool = False  # electricity or gas fitted more than 15 years ago
    furnished_items: List[str] = []
    # Money
    rent: Annotated[float, Field(gt=0, le=100_000, allow_inf_nan=False)]
    charges: Money = 0
    charges_mode: Literal["provisions", "reel", "forfait"]
    deposit: Money
    relocation_cap_applies: bool = False
    reference_rent_applies: bool = False
    reference_rent: Optional[Money] = None  # € per m2
    reference_rent_max: Optional[Money] = None
    supplement_reason: Text = ""
    previous_rent: Optional[Money] = None  # only if the last tenant left less than 18 months ago
    previous_rent_paid_on: Optional[date] = None
    previous_rent_reviewed_on: Optional[date] = None
    rent_review: bool = False
    irl_quarter: Annotated[str, Field(pattern=r"^$|^(1er|2e|3e|4e) trimestre 20\d\d$")] = ""
    payment_day: Annotated[int, Field(ge=1, le=28)] = 1
    payment_in_advance: bool = True
    payment_place: Text = ""
    works_done: Text = ""
    other_termination_reasons: bool = True

    @model_validator(mode="after")
    def _complete(self) -> "LeaseTerms":
        needed = [
            (self.landlord_kind != "personne_physique" and not self.company_name, "Indiquez le nom de la société."),
            (bool(self.room) and not (self.room_surface and self.shared_rooms),
             "Indiquez la surface de la chambre et les pièces partagées."),
            (bool(self.room_surface) and self.room_surface > self.surface,
             "La chambre ne peut pas être plus grande que le logement."),
            (self.heating == "collectif" and not self.heating_split,
             "Chauffage collectif : indiquez comment la consommation est répartie."),
            (self.hot_water == "collective" and not self.hot_water_split,
             "Eau chaude collective : indiquez comment la consommation est répartie."),
            (self.previous_rent is not None and not self.previous_rent_paid_on,
             "Indiquez quand le précédent locataire a payé ce loyer."),
            (self.rent_review and not self.irl_quarter, "Indiquez le trimestre de référence de l'IRL."),
            (self.reference_rent_applies and not (self.reference_rent and self.reference_rent_max),
             "Indiquez le loyer de référence et le loyer de référence majoré."),
            (self.charges_mode == "reel" and self.charges > 0,
             "Sans provision ni forfait, le montant mensuel des charges est de 0 €."),
            (bool(set(self.furnished_items) - set(FURNISHED_REQUIRED_ITEMS)), "Élément de mobilier inconnu."),
        ]
        problems = [message for wrong, message in needed if wrong]
        if problems:
            raise ValueError(" ".join(problems))
        return self

    @property
    def supplement(self) -> float:
        """What the rent adds to the ceiling set by the prefect ("complément de loyer")."""
        if not self.reference_rent_applies:
            return 0
        return max(0, round(self.rent - self.reference_rent_max * self.surface, 2))

    def problems(self) -> list[str]:
        """What these answers may not say together. Deposit, furniture, class G and
        annexes are checked in `lease_rules`."""
        typed = "\n".join(value for value in self.model_dump().values() if isinstance(value, str))
        found = [f"Une de vos réponses ajoute une clause que le bail officiel ne prévoit pas : {note}." for _, note in forbidden_clauses(typed)]
        if has_disguised_word(CONTROLS_RE.sub(" ", typed)):
            found.append("Une de vos réponses contient des caractères inhabituels : écrivez-la en alphabet latin.")
        if self.lease_type == "vide" and self.charges_mode == "forfait" and not self.room:
            found.append("Un forfait de charges n'est possible en location nue que pour une colocation (loi 89, art. 23).")
        if self.dpe_class in "FG":
            if self.previous_rent is not None and self.rent > self.previous_rent:
                found.append(f"Un logement classé {self.dpe_class} ne peut pas être reloué plus cher (loi 89, art. 17).")
            if self.rent_review:
                found.append(f"Le loyer d'un logement classé {self.dpe_class} ne peut pas être révisé (loi 89, art. 17-1).")
            if self.supplement:
                found.append(f"Un logement classé {self.dpe_class} ne peut pas avoir de complément de loyer (loi ELAN, art. 140).")
        if self.supplement and not self.supplement_reason:
            found.append("Le loyer dépasse le loyer de référence majoré : décrivez ce qui justifie "
                         "un complément de loyer, ou baissez le loyer.")
        return found

    def words(self, parties: Parties, by_agency: bool = False) -> dict[str, str]:
        """A value for each blank of the official model."""
        person = self.landlord_kind == "personne_physique"
        kind = {"personne_physique": "personne physique", "personne_morale": "personne morale",
                "sci_familiale": "personne morale, société civile constituée exclusivement entre parents "
                                 "et alliés jusqu'au quatrième degré inclus"}[self.landlord_kind]
        if by_agency:  # the signed-in person is the agency's, not the owner
            name = self.owner_name if person else self.company_name
        else:
            name = parties.landlord if person else f"{self.company_name}, représentée par {parties.landlord}"
        duration = {"meuble": "un an", "etudiant": "neuf mois",
                    "vide": "six ans" if self.landlord_kind == "personne_morale" else "trois ans"}[self.lease_type]
        review = self.rent_review
        room = f"chambre {self.room}" if self.room else ""
        area, rooms = f"{self.surface:g}".replace(".", ","), str(self.rooms)
        if room:  # the model prints "m2" after the area
            own = f"{self.room_surface:g}".replace(".", ",")
            area = f"{own} m² pour la {room}, dans un logement de {area}"
            rooms = f"1 ({room}), dans un logement de {rooms} pièces"
        return {
            "bailleur_designation": f"{name}, {self.landlord_address}, {kind}",
            "locataire_designation": parties.tenant,
            "logement_localisation": ", ".join(p for p in (parties.address, self.address_details, room) if p),
            "logement_id_fiscal": self.fiscal_id,
            "logement_type_habitat": f"immeuble {self.building}",
            "logement_regime": "copropriété" if self.ownership == "copropriete" else "mono propriété",
            "logement_periode_construction": self.built,
            "logement_surface_habitable": area,
            "logement_nb_pieces": rooms,
            "autres_parties": " ; ".join(p for p in (
                room and f"pièces partagées avec les autres occupants : {self.shared_rooms}", self.other_parts) if p) or NONE,
            "equipements": self.equipment or NONE,
            "chauffage_modalite": ", ".join(p for p in (self.heating, self.heating_split) if p),
            "ecs_modalite": ", ".join(p for p in (self.hot_water, self.hot_water_split) if p),
            "logement_dpe_classe": self.dpe_class,
            "destination_locaux": "usage d'habitation",
            "locaux_privatifs": " ; ".join(p for p in (room, self.private_areas) if p) or NONE,
            "locaux_communs": self.shared_areas or NONE,
            "equipement_tic": self.telecoms or NONE,
            "date_prise_effet": long_date(self.start_date),
            "duree_contrat": duration,
            "loyer_mensuel": euros(self.rent),
            "loyer_relocation_plafonne": yes_no(self.relocation_cap_applies),
            "loyer_reference_applicable": yes_no(self.reference_rent_applies),
            "loyer_reference": number(self.reference_rent) if self.reference_rent_applies else NONE,
            "loyer_reference_majore": number(self.reference_rent_max) if self.reference_rent_applies else NONE,
            "complement_loyer": (
                f"loyer de base {euros(self.rent - self.supplement)}, complément de loyer {euros(self.supplement)}, "
                f"justifié par : {self.supplement_reason}") if self.supplement else NONE,
            "loyer_precedent": self._previous(),
            "revision_date": "chaque année, à la date anniversaire du contrat" if review else "Sans révision",
            "revision_irl": self.irl_quarter if review else NONE,
            "charges_modalite": {
                "provisions": "Provisions sur charges avec régularisation annuelle",
                "reel": "Paiement périodique des charges sans provision",
                "forfait": "Récupération des charges par le bailleur sous la forme d'un forfait"}[self.charges_mode],
            "charges_montant": NONE if self.charges_mode == "reel" else f"{euros(self.charges)} par mois",
            "charges_forfait_revision": (
                "dans les mêmes conditions que le loyer principal" if self.charges_mode == "forfait" and review else NONE),
            "colocation_assurance": "Non",
            "paiement_periodicite": "mensuelle",
            "paiement_terme": "à échoir" if self.payment_in_advance else "à terme échu",
            "paiement_date": f"le {'1er' if self.payment_day == 1 else self.payment_day} de chaque mois",
            "paiement_lieu": self.payment_place or NONE,
            "premiere_echeance": f"loyer {euros(self.rent)} + charges {euros(self.charges)} = "
                                 f"{euros(self.rent + self.charges)}",
            "energie_montant": self.energy_cost,
            "energie_annees": self.energy_year,
            "travaux_effectues": self.works_done or "Néant",
            "depot_garantie": euros(self.deposit),
            "autres_motifs_resiliation": self._other_reasons(),
            "autres_conditions": "Néant",
            "date_signature": "(date de la dernière signature électronique, inscrite dans la preuve de signature)",
            "lieu_signature": "(signature électronique à distance)",
        }

    def _previous(self) -> str:
        if self.previous_rent is None:
            return NONE
        reviewed = long_date(self.previous_rent_reviewed_on) if self.previous_rent_reviewed_on else "aucune"
        return (f"{euros(self.previous_rent)}, versé le {long_date(self.previous_rent_paid_on)}, "
                f"dernière révision : {reviewed}")

    def _other_reasons(self) -> str:
        """The words of the model itself, for the reasons that apply."""
        reasons = []
        if self.other_termination_reasons:
            reasons += [
                "la non-souscription d'une assurance des risques locatifs, qui ne produit effet qu'un mois après "
                "commandement demeuré infructueux",
                "le non-respect de l'obligation d'user paisiblement des locaux loués, résultant de troubles de "
                "voisinage constatés par une décision de justice passée en force de chose jugée"]
        if self.main_residence_only:
            reasons.append(
                "le non-respect de l'obligation d'occuper le logement exclusivement à titre de résidence principale ; "
                "dans ce dernier cas, la clause ne peut produire effet qu'à l'expiration d'un délai de mise en demeure "
                "fixé par le maire conformément au II de l'article L. 481-4 du code de l'urbanisme")
        return f"résiliation de plein droit du contrat de location pour {' ; '.join(reasons)}." if reasons else NONE


def number(amount: float) -> str:
    return f"{amount:,.2f}".replace(",", " ").replace(".", ",")


def euros(amount: float) -> str:
    return f"{number(amount)} €"


def yes_no(value: bool) -> str:
    return "Oui" if value else "Non"


def long_date(day: date) -> str:
    return f"{'1er' if day.day == 1 else day.day} {_MONTHS[day.month - 1]} {day.year}"
