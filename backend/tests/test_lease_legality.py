"""
Lease legality red-line screen tests (DOSSIER §5.6, LU-1..LU-5).

Deterministic rule-set, so fully testable offline. Asserts the VALIDATED vs ATTACHED
tier and the specific flags raised.
"""

import html
import re
from pathlib import Path

import pytest

from app.services import lease_legality as ll

# A compliant-looking French lease body: FR-law anchors, all 3 mandatory annexes,
# no prohibited clause, comfortably over the text-layer threshold.
COMPLIANT = (
    "CONTRAT DE LOCATION soumis à la loi du 6 juillet 1989. "
    "Entre le bailleur et le locataire désignés ci-dessus, il est convenu ce qui suit. "
    "Le présent bail porte sur un logement loué à usage de résidence principale. "
    "Un dépôt de garantie d'un montant d'un mois de loyer hors charges est versé. "
    "Annexes obligatoires jointes au contrat : le diagnostic de performance énergétique, "
    "l'état des risques et pollutions, ainsi que la notice d'information réglementaire. "
    "Le loyer est payable mensuellement à terme échu. "
    "Le contrat est résilié de plein droit pour défaut de paiement, six semaines après un "
    "commandement de payer demeuré infructueux. "
    "Fait en deux exemplaires originaux remis à chacune des parties."
)


def test_compliant_lease_is_validated():
    res = ll.screen_lease_text(COMPLIANT)
    assert res.status == ll.VALIDATED
    assert res.flags == []


def test_no_text_layer_is_attached_lu1():
    res = ll.screen_lease_text("   ")
    assert res.status == ll.ATTACHED
    assert "LU1_no_text_layer" in res.flags


def test_short_text_is_attached_lu1():
    res = ll.screen_lease_text("Bail loi du 6 juillet 1989.")  # below the min-chars threshold
    assert res.status == ll.ATTACHED
    assert "LU1_no_text_layer" in res.flags


def test_missing_annexes_flagged_lu4():
    text = (
        "CONTRAT DE LOCATION soumis à la loi du 6 juillet 1989 entre le bailleur et le "
        "locataire. Un dépôt de garantie est versé. Le loyer est payable mensuellement. "
        "Le présent bail ne comporte aucune annexe particulière jointe à ce jour, ce qui "
        "doit être complété ultérieurement par les parties avant la remise des clés."
    )
    res = ll.screen_lease_text(text)
    assert res.status == ll.ATTACHED
    assert "LU4_missing_dpe" in res.flags
    assert "LU4_missing_erp" in res.flags
    assert "LU4_missing_notice" in res.flags


def test_not_french_law_flagged_lu5():
    text = (
        "RESIDENTIAL TENANCY AGREEMENT. This contract sets out the terms agreed between the "
        "parties for the rental of the premises described above for residential occupation. "
        "The security amount and the monthly payment are set out in the schedule attached "
        "hereto and form part of this agreement between the contracting parties hereunder."
    )
    res = ll.screen_lease_text(text)
    assert res.status == ll.ATTACHED
    assert "LU5_not_french_law" in res.flags


def test_foreign_governing_law_flagged_lu5():
    text = COMPLIANT + " This agreement is submitted to the laws of England and Wales."
    res = ll.screen_lease_text(text)
    assert res.status == ll.ATTACHED
    assert "LU5_foreign_governing_law" in res.flags


def test_prohibited_clause_salaire_flagged_lu2():
    text = COMPLIANT + " Le loyer est recouvré par prélèvement automatique sur salaire du locataire."
    res = ll.screen_lease_text(text)
    assert res.status == ll.ATTACHED
    assert "LU2_art4_salaire" in res.flags


def test_prohibited_clause_renonciation_flagged_lu2():
    text = COMPLIANT + " Par les présentes, le locataire renonce à tout recours prévu par la loi."
    res = ll.screen_lease_text(text)
    assert "LU2_art4_renonciation" in res.flags


def test_as_dict_shape():
    d = ll.screen_lease_text(COMPLIANT).as_dict()
    assert set(d.keys()) == {"status", "flags", "notes", "blocked"}
    assert d["status"] == ll.VALIDATED


def test_foreign_governing_law_whitespace_tolerant_lu5():
    # Real PDFs extract varied spacing/casing — the screen must still fire (I1 fix).
    for variant in (
        "Loi applicable: droit anglais.",
        "loi applicable :  droit  belge",
        "Le présent contrat est régi par le droit suisse.",
    ):
        res = ll.screen_lease_text(COMPLIANT + " " + variant)
        assert "LU5_foreign_governing_law" in res.flags, variant


def test_extract_failure_yields_attached_not_false_scanned():
    # Corrupt/non-PDF bytes → extraction error → honest LU1_extract_failed (not a
    # false "scanned document" verdict), ATTACHED, never VALIDATED (C2 fix).
    res = ll.screen_lease_pdf(b"not a pdf at all")
    assert res.status == ll.ATTACHED
    assert res.flags == ["LU1_extract_failed"]


def test_extract_pdf_text_raises_on_unreadable_bytes():
    import pytest
    with pytest.raises(ll.LegalityExtractError):
        ll.extract_pdf_text(b"not a pdf")


def test_the_mandatory_termination_clause_is_looked_for():
    without = COMPLIANT.replace("six semaines", "sans délai")
    assert "LU4_missing_termination_clause" in ll.screen_lease_text(without).flags


def test_figures_that_differ_from_what_was_agreed_are_flagged():
    text = COMPLIANT + " Loyer : 1 080,00 €. Charges : 45 €. Dépôt : 1.080 €."
    assert ll.screen_lease_text(text, amounts={"Le loyer": 1080, "Les charges": 45, "Rien": 0}).flags == []
    res = ll.screen_lease_text(text, amounts={"Le loyer": 1100, "Les charges": 4.5})
    assert res.flags == ["LU8_amount_differs"] * 2
    assert "1100.00 €" in res.notes[0]


def test_a_hostile_text_is_read_quickly():
    import time
    start = time.monotonic()
    for unit in ("resili", "resilie de plein droit ", "clause resolutoire six (", "assurance "):
        ll.screen_lease_text(unit * (3_000_000 // len(unit)))
    assert time.monotonic() - start < 8


@pytest.mark.parametrize("typed", [
    "Une pénalité en cas d’infraction au règlement",
    "Une pénalité en cas d'infraction au règlement",
    "Une péna\u200blité en cas d'infraction",
    "Une péna\u00adlité en cas d'infraction",
    "Une pénalité\x00en  cas\td'infraction",
])
def test_a_forbidden_clause_is_found_however_it_is_typed(typed):
    assert [code for code, _ in ll.forbidden_clauses(typed)] == ["art4_penalite"]


def test_a_text_too_long_to_read_whole_is_never_validated():
    clean = ll.screen_lease_text(COMPLIANT)
    assert clean.status == ll.VALIDATED
    long = ll.screen_lease_text(COMPLIANT + " mot" * 150_000 + " Le locataire renonce a tous ses droits.")
    assert long.status == ll.ATTACHED
    assert "LU1_text_too_long" in long.flags


def test_long_runs_of_spaces_are_read_quickly():
    import time
    start = time.monotonic()
    ll.screen_lease_text(COMPLIANT + ("loi applicable" + " \n" * 40_000) * 4)
    assert time.monotonic() - start < 8


@pytest.mark.parametrize("word", ["pén\u0430lité", "péna\u3164lité", "péna\x01lité", "péna\x81lité", "péna\ue000lité", "сас", "\u0430", "pɑr"])
def test_a_disguised_word_is_never_validated(word):
    res = ll.screen_lease_text(COMPLIANT + f" Une {word} en cas d'infraction.")
    assert (res.status, res.flags) == (ll.ATTACHED, ["LU1_disguised_text"])


@pytest.mark.parametrize("text", ["Cœur, façade, ﬁn, 21,5 m², 150 kWh/m²/an, n° 3, l’été, 540 €", "e\u0301te\u0301", "", "Ω et 5 µg", "Rue Işık, Łódź, Søren, cœur, Straße"])
def test_ordinary_french_is_not_disguised(text):
    assert not ll.has_disguised_word(text)


def test_a_variation_selector_does_not_hide_a_clause():
    assert ll.forbidden_clauses("Une péna\ufe0flité en cas d'infraction")


@pytest.mark.parametrize("clause", [
    "Le loyer fera l'objet d'un prélèvement automatique sur salaire.",
    "Le bailleur percevra des pénalités en cas d'infraction au règlement intérieur.",
    "Le locataire renonce à tout recours contre le bailleur.",
    "Le locataire renonce à tout recours à l'encontre du bailleur.",
    "Le locataire renonce expressément à tous ses recours contre le propriétaire.",
    "Les locataires renoncent à tout recours judiciaire ou amiable contre leur bailleur.",
    "Les frais de quittance sont à la charge du locataire.",
    "Les frais d'expédition de la quittance sont à la charge du locataire.",
    "Le locataire paiera des frais de relance de 15 euros.",
    "Sans préavis, le locataire renonce à tout recours contre le bailleur.",
    "Le dépôt ne sera pas restitué en cas de retard, pénalité en cas d'infraction applicable de plein droit.",
])
def test_a_listed_forbidden_wording_stops_the_signature(clause):
    legality = ll.screen_lease_text(f"{COMPLIANT} {clause}").as_dict()
    assert ll.is_blocked(legality)
    assert legality["blocked"][0]["passage"]
    assert not ll.is_blocked({**legality, "review": "lifted"})
    assert ll.is_blocked({**legality, "review": "kept"})


@pytest.mark.parametrize("sentence", [
    "Aucun frais de quittance ne sera demandé au locataire.",
    "Le présent bail ne contient pas de clause pénale.",
    "Le contrat est conclu sans frais de relance.",
    "L'assureur du bailleur renonce à tout recours contre le locataire.",
    "L'assureur du locataire garantit les dommages et renonce à tout recours contre le bailleur.",
    "Le locataire justifie d'une assurance souscrite auprès de l'assureur de son choix.",
    "",
])
def test_a_lawful_sentence_never_stops_the_signature(sentence):
    assert not ll.is_blocked(ll.screen_lease_text(f"{COMPLIANT} {sentence}").as_dict())


@pytest.mark.parametrize("clause", [
    "Une clause pénale de 10 % s'applique à tout retard.",
    "Une astreinte par jour de retard de 50 euros est due.",
    "Le locataire renonce à son droit de visite de la cave.",
    "Le locataire accepte une renonciation à tout maintien dans les lieux.",
])
def test_a_point_the_law_does_not_clearly_list_is_shown_but_stops_nothing(clause):
    legality = ll.screen_lease_text(f"{COMPLIANT} {clause}").as_dict()
    assert legality["flags"] and not ll.is_blocked(legality)


def test_no_article_letter_is_quoted():
    assert not [note for note, _ in ll._PROHIBITED_CLAUSES.values() if "art. 4" in note]


def test_the_person_who_decides_sees_that_a_sentence_rules_the_clause_out():
    blocked = ll.screen_lease_text(f"{COMPLIANT} Est réputée non écrite toute clause qui autorise le bailleur à percevoir "
                                   "des amendes ou des pénalités en cas d'infraction aux clauses du contrat.").blocked
    assert "reputee non ecrite" in blocked[0]["passage"]


def test_the_official_models_and_notices_never_stop_the_signature():
    texts = [p for p in (Path(ll.__file__).parent / "lease_models").rglob("*") if p.suffix in (".md", ".html")]
    assert texts
    for path in texts:
        assert ll.blocking_passages(re.sub(r"<[^>]+>", " ", html.unescape(path.read_text()))) == [], path


def test_every_forbidden_passage_is_listed_for_the_person_who_decides():
    blocked = ll.screen_lease_text(
        f"{COMPLIANT} Le contrat est conclu sans frais de relance. Article 8 : frais de relance de 10 %. "
        + "Les parties relisent le contrat. " * 12 + "Article 9 : frais de relance de 20 %.").blocked
    assert [("10 %" in b["passage"], "20 %" in b["passage"]) for b in blocked] == [(True, False), (False, True)]


def test_missing_items_are_shown_but_never_stop_the_signature():
    legality = ll.screen_lease_text("Contrat entre le bailleur et le locataire. " * 10).as_dict()
    assert legality["flags"] and not ll.is_blocked(legality)
    assert not ll.is_blocked(None)
