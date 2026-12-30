"""The file an agency fills in to add many homes."""

from datetime import date
from decimal import Decimal

import pytest

from app.services.listing_file import COLUMNS, MAX_LINES, FileProblem, model_file, read_homes

HOME = {column.name: column.example for column in COLUMNS}


def file(*homes, delimiter=";", encoding="utf-8", names=tuple(HOME)):
    lines = [delimiter.join(names)]
    lines += [delimiter.join(f'"{value}"' for value in ({**HOME, **home}[name] for name in names)) for home in homes]
    return "\r\n".join(lines).encode(encoding)


def problems(**changes):
    return [(p["line"], p["column"], p["problem"]) for p in read_homes(file(changes))[1]]


def test_the_model_can_be_sent_back_as_it_is():
    [(line, reference, home)], wrong = read_homes(model_file())
    assert (line, reference, wrong) == (2, "A-102", [])
    assert (home.title, home.size_sqm, home.furnished) == ("Studio meublé près du tram", Decimal("20.5"), True)
    assert (home.available_from, home.agency_fee_zone, home.charges_mode) == (date(2027, 9, 1), "tendue", "provisions")


@pytest.mark.parametrize("delimiter,encoding", [(";", "cp1252"), (",", "utf-8-sig"), ("\t", "utf-8")])
def test_files_from_a_spreadsheet(delimiter, encoding):
    homes, wrong = read_homes(file({}, delimiter=delimiter, encoding=encoding))
    assert wrong == [] and homes[0].home.address_line2 == "Bâtiment B"


@pytest.mark.parametrize("changes,expected", [
    ({"reference": ""}, ("reference", "missing")),
    ({"titre": ""}, ("titre", "missing")),
    ({"titre": "Court"}, ("titre", "refused")),
    ({"ville": "x" * 101}, ("ville", "too_long")),
    ({"loyer_hors_charges": "cher"}, ("loyer_hors_charges", "number")),
    ({"loyer_hors_charges": "NaN"}, ("loyer_hors_charges", "number")),
    ({"loyer_hors_charges": "1e9"}, ("loyer_hors_charges", "number")),
    ({"loyer_hors_charges": "0"}, ("loyer_hors_charges", "refused")),
    ({"chambres": "1,5"}, ("chambres", "whole")),
    ({"meuble": "peut-être"}, ("meuble", "yes_no")),
    ({"type": "château"}, ("type", "type")),
    ({"classe_dpe": "H"}, ("classe_dpe", "refused")),
    ({"disponible_le": "31/02/2027"}, ("disponible_le", "date")),
    ({"zone": "bleue"}, ("zone", "zone")),
    ({"honoraires_locataire": "207"}, ("honoraires_locataire", "agency_fees_over_cap")),
    ({"zone": ""}, ("honoraires_locataire", "agency_fees_missing")),
    ({"reglement_des_charges": "gratuit"}, ("reglement_des_charges", "charges_mode")),
    ({"reglement_des_charges": "réel"}, ("reglement_des_charges", "agency_charges_not_monthly")),
    ({"reglement_des_charges": "forfait", "meuble": "non"}, ("reglement_des_charges", "agency_charges_fixed_unfurnished")),
])
def test_each_mistake_is_named(changes, expected):
    assert problems(**changes) == [(2, *expected)]


def test_fees_can_wait_but_money_and_words_are_read_as_written():
    homes, wrong = read_homes(file({"zone": "", "honoraires_locataire": "", "honoraires_etat_des_lieux": "",
                                    "loyer_hors_charges": "1 540,50 €", "type": "Appartement", "meuble": "NON"}))
    assert wrong == []
    assert (homes[0].home.monthly_rent, homes[0].home.property_type, homes[0].home.furnished) == (Decimal("1540.50"), "apartment", False)


def test_line_numbers_are_those_of_the_spreadsheet():
    content = file({}, {"description": "Deux\nlignes"}, {"ville": ""}).replace(b'\r\n"', b'\r\n\r\n"', 1)
    assert [(p["line"], p["column"]) for p in read_homes(content)[1]] == [(6, "ville")]


def test_a_file_cannot_choose_what_the_server_decides():
    names = (*HOME, "status", "by_agency", "ownership_verified")
    content = file({"status": "active", "by_agency": "non", "ownership_verified": "oui"}, names=names)
    home = read_homes(content)[0][0].home.model_dump()
    assert not {"status", "by_agency", "ownership_verified"} & home.keys()


@pytest.mark.parametrize("content,code", [
    (b"", "columns"), (b"PK\x03\x04\x00\x00", "unreadable"), (file(), "empty"), (file(*[{}] * (MAX_LINES + 1)), "too_many"),
])
def test_files_that_cannot_be_read(content, code):
    with pytest.raises(FileProblem) as problem:
        read_homes(content)
    assert problem.value.code == code
