"""
What goes in each blank of the official models of 1 October 2026, in the order the blanks
appear. The text itself is never copied here: `registry.load_fill_model` puts these
names in place of the blanks.
"""

_PARTIES = ("bailleur_designation", "mandataire_designation", "carte_pro_garant", "locataire_designation")
_HOME = (
    "logement_localisation", "logement_id_fiscal", "logement_type_habitat", "logement_regime",
    "logement_periode_construction", "logement_surface_habitable", "logement_nb_pieces", "autres_parties",
    "equipements", "chauffage_modalite", "ecs_modalite", "logement_dpe_classe", "destination_locaux",
    "locaux_privatifs", "locaux_communs", "equipement_tic", "date_prise_effet", "duree_contrat",
)
_RENT = (
    "loyer_mensuel", "loyer_relocation_plafonne", "loyer_reference_applicable", "loyer_reference",
    "loyer_reference_majore", "complement_loyer", "loyer_precedent", "revision_date", "revision_irl",
    "charges_modalite", "charges_montant", "charges_forfait_revision",
)
_PAYMENT = (
    "colocation_assurance", "colocation_assurance_total", "colocation_assurance_mois",
    "paiement_periodicite", "paiement_terme", "paiement_date", "paiement_lieu", "premiere_echeance",
    "renouvellement_hausse", "renouvellement_application", "energie_montant", "energie_annees",
    "travaux_effectues", "travaux_bailleur", "travaux_locataire", "depot_garantie", "clause_solidarite",
    "autres_motifs_resiliation",
    "honoraires_plafond_dossier", "honoraires_plafond_edl", "honoraires_bailleur_dossier",
    "honoraires_bailleur_edl", "honoraires_bailleur_autres", "honoraires_locataire_dossier",
    "honoraires_locataire_edl",
    "autres_conditions", "date_signature", "lieu_signature", "signature_mandataire",
)

VIDE = (*_PARTIES, *_HOME, "evenement_duree_reduite", *_RENT, "economies_charges", "economies_travaux", *_PAYMENT)
MEUBLE = (*_PARTIES, *_HOME, *_RENT, *_PAYMENT)
