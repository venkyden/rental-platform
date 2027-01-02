"""
The lease Roomivo writes: the official model in force since 1 October 2026, with every
blank filled from the landlord's answers, the information notice and the diagnostics.
"""

import re
import unicodedata

import fitz
import pytest
from pydantic import ValidationError

from app.services import esign
from app.services.lease_document import AnnexError, build_lease_pdf, check_annex, missing_reports, notice_pdf
from app.services.lease_models import registry
from app.services.lease_rules import FURNISHED_REQUIRED_ITEMS
from app.services.lease_terms import LeaseTerms, Parties

PARTIES = Parties(landlord="Priya Sharma", tenant="Łukasz Mehta <b>", address="12 rue Kervégan, 44000 Nantes")
BASE = dict(
    lease_type="meuble", start_date="2027-02-01", landlord_kind="personne_physique", landlord_address="3 quai de la Fosse, 44000 Nantes",
    fiscal_id="441090123456", building="collectif", ownership="copropriete", built="de 1949 à 1974",
    surface=21.5, rooms=1, heating="individuel", hot_water="individuelle", dpe_class="D",
    energy_cost="entre 480 € et 700 €", energy_year="2021, 2022 et 2023",
    rent=540, charges=40, charges_mode="provisions", deposit=1080,
    furnished_items=list(FURNISHED_REQUIRED_ITEMS),
)


def terms(**changes) -> LeaseTerms:
    return LeaseTerms(**{**BASE, **changes})


def pdf(pages=1, text="Diagnostic") -> bytes:
    doc = fitz.open()
    for n in range(pages):
        doc.new_page().insert_text((72, 72), f"{text} {n + 1}")
    return doc.tobytes()


ANNEXES = {"dpe": pdf(text="DPE"), "erp": pdf(2, "ERP")}


def lease(annexes=ANNEXES, draft=False, **changes):
    return build_lease_pdf(terms(**changes), PARTIES, annexes, draft=draft)


def text_of(content: bytes) -> str:
    with fitz.open(stream=content) as doc:
        text = " ".join(page.get_text() for page in doc)
    return re.sub(r"\s+", " ", unicodedata.normalize("NFKC", text))  # the font joins "ff" into one sign


@pytest.mark.parametrize("lease_type", ["vide", "meuble", "etudiant"])
def test_the_model_in_force_has_a_value_for_each_blank(lease_type):
    assert registry.CURRENT_TEMPLATE_VERSION == "2026.10"
    filled = registry.load_fill_model(lease_type)
    assert "[" not in filled and "…" not in filled
    # Without its values, the text is the official one without its blanks.
    assert re.sub(r"\{\{\w+\}\}", "", filled) == registry.BLANK_RE.sub("", registry.load_model(lease_type))


@pytest.mark.parametrize("changes, expected", [
    ({}, ["LOGEMENT MEUBLÉ", "Durée du contrat : un an", "540,00 €", "1 080,00 €", "580,00 €", "21,5 m2"]),
    ({"lease_type": "etudiant"}, ["Durée du contrat : neuf mois"]),
    ({"lease_type": "vide", "deposit": 540}, ["LOGEMENT NU", "Durée du contrat : trois ans"]),
    ({"lease_type": "vide", "deposit": 540, "landlord_kind": "personne_morale", "company_name": "SCI Bouffay"},
     ["Durée du contrat : six ans", "SCI Bouffay", "représentée par Priya Sharma"]),
])
def test_a_finished_lease(changes, expected):
    result = lease(**changes)
    assert result.blocking == []
    text = text_of(result.pdf)
    for words in [*expected, "Priya Sharma", "Łukasz Mehta <b>", "441090123456", "1er février 2027",
                  "La clause de résiliation de plein droit ne produit effet que six semaines",
                  esign.compute_document_hash(ANNEXES["erp"])[:32]]:
        assert words in text, words
    assert "{{" not in text and "PROJET" not in text


def test_the_contract_is_short_and_the_long_notice_is_a_file_of_its_own():
    with fitz.open(stream=lease().pdf) as doc:
        assert doc.page_count <= 6
    assert "CONTENU DE LA NOTICE D'INFORMATION" in text_of(notice_pdf())
    assert notice_pdf() is notice_pdf()  # the same file for everyone


def test_a_lease_may_wait_for_its_reports():
    assert "PROJET" in text_of(lease(annexes={}, draft=True).pdf)
    waiting = lease(annexes={})
    assert waiting.blocking == [] and "Pas encore joints au jour de ce bail : Diagnostic" in text_of(waiting.pdf)
    assert "Pas encore joints" not in text_of(lease().pdf)


@pytest.mark.parametrize("changes, annexes, missing", [
    ({}, [], ["dpe", "erp"]), ({}, ["dpe"], ["erp"]), ({}, ANNEXES, []),
    ({"built": "avant 1949"}, ANNEXES, ["plomb"]), ({"old_wiring": True}, ANNEXES, ["electricite_gaz"]),
])
def test_the_reports_the_law_asks_for(changes, annexes, missing):
    assert missing_reports(terms(**changes), annexes) == missing


@pytest.mark.parametrize("changes, annexes, reason", [
    ({"dpe_class": "G"}, ANNEXES, "classé G"),
    ({"deposit": 1100}, ANNEXES, "dépôt de garantie"),
    ({"furnished_items": []}, ANNEXES, "Mobilier"),
    ({"lease_type": "vide", "deposit": 540, "charges_mode": "forfait"}, ANNEXES, "forfait"),
    ({"dpe_class": "F", "previous_rent": 500, "previous_rent_paid_on": "2026-11-01"}, ANNEXES, "classé F"),
    ({"dpe_class": "F", "rent_review": True, "irl_quarter": "3e trimestre 2026"}, ANNEXES, "classé F"),
    ({"reference_rent_applies": True, "reference_rent": 15, "reference_rent_max": 18}, ANNEXES, "complément"),
    ({"reference_rent_applies": True, "reference_rent": 15, "reference_rent_max": 18, "dpe_class": "F",
      "supplement_reason": "terrasse"}, ANNEXES, "classé F"),
])
def test_what_stops_a_lease(changes, annexes, reason):
    result = lease(annexes, **changes)
    assert result.pdf is None
    assert any(reason in blocking for blocking in result.blocking), result.blocking


def test_a_rent_above_the_ceiling_states_its_supplement():
    text = text_of(lease(reference_rent_applies=True, reference_rent=15, reference_rent_max=18,
                         supplement_reason="terrasse de 12 m2").pdf)
    # 21.5 m2 at 18 €: 387 €, and 153 € on top.
    assert "387,00 €" in text and "153,00 €" in text and "terrasse de 12 m2" in text


@pytest.mark.parametrize("changes", [
    {"fiscal_id": "123"}, {"surface": 0}, {"rent": 0}, {"deposit": -1}, {"rent": float("nan")},
    {"heating": "collectif"}, {"previous_rent": 500}, {"landlord_kind": "personne_morale"},
    {"rent_review": True}, {"reference_rent_applies": True}, {"charges": 20, "charges_mode": "reel"},
    {"surprise": "clause maison"}, {"lease_type": "mobilite"}, {"landlord_address": "x" * 501},
])
def test_answers_that_make_no_sense_are_refused(changes):
    with pytest.raises(ValidationError):
        terms(**changes)


def test_only_what_applies_is_written():
    plain = text_of(lease().pdf)
    assert "Le cas échéant, Servitude de résidence principale" not in plain
    assert "alinéas 1 à 3" not in plain  # agency fees: nobody was paid to find the tenant
    marked = text_of(lease(main_residence_only=True).pdf)
    assert "Le cas échéant, Servitude de résidence principale" in marked
    assert "L. 481-4 du code de l'urbanisme" in marked


@pytest.mark.parametrize("content", [b"", b"not a pdf", b"%PDF-1.7 broken"])
def test_an_annex_must_open(content):
    with pytest.raises(AnnexError):
        check_annex(content)


def test_an_annex_with_a_password_or_too_many_pages_is_refused():
    locked = fitz.open(stream=pdf())
    with pytest.raises(AnnexError):
        check_annex(locked.tobytes(encryption=fitz.PDF_ENCRYPT_AES_256, user_pw="x", owner_pw="y"))
    with pytest.raises(AnnexError):
        check_annex(pdf(101))


def test_a_long_answer_stays_inside_the_page():
    with fitz.open(stream=lease(equipment="m" * 500).pdf) as doc:
        words = [w for page in doc for w in page.get_text("words") if "mmmm" in w[4]]
        assert sum(w[4].count("m") for w in words) >= 500
        assert all(w[2] <= doc[0].rect.width for w in words)


def test_a_hidden_character_does_not_cut_the_lease_short():
    text = text_of(lease(equipment="four\x00 et\x0c hotte").pdf)
    assert "four et hotte" in text and "XI. Annexes" in text


def test_the_bail_mobilite_has_no_current_model():
    with pytest.raises(KeyError):
        registry.load_fill_model("mobilite")


def test_a_clause_the_law_forbids_can_not_hide_in_an_answer():
    result = lease(works_done="Le locataire renonce à tous ses droits")
    assert result.pdf is None
    assert any("Renonciation du locataire" in reason for reason in result.blocking)



def test_an_answer_in_disguised_letters_is_refused():
    assert any("inhabituels" in p for p in terms(energy_cost="p\u0435nalité").problems())
