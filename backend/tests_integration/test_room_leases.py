"""The lease of one room, and what the form fills in from the listing and the energy register."""
from datetime import timedelta

import pytest

from app.core.timeutils import utcnow
from app.services.ademe_dpe import DPEResult
from app.services.lease_terms import LeaseTerms
from app.services.official_lease import answers_from_register
from tests_integration.conftest import auth
from tests_integration.test_lease_file import codes, files  # noqa: F401 (fixtures)
from tests_integration.test_official_leases import START, _create, _read, _setup, _terms

SHARED = dict(is_colocation=True, size_sqm=74, rooms_count=4, monthly_rent=480, deposit=480, charges_included=True,
              room_details=[{"surface": 12, "available_from": START}, {"surface": 11, "status": "occupied"}])
ROOM = dict(room=1, room_surface=12, shared_rooms="cuisine, séjour, salle d'eau", surface=74, rooms=4,
            rent=420, charges=60, charges_mode="forfait", deposit=480)


async def _start(client, landlord, application):
    r = await client.get(f"/leases/official/form?application_id={application.id}", headers=auth(landlord))
    assert r.status_code == 200, r.text
    return r.json()


async def test_a_room_with_charges_included_starts_from_what_is_known(client):
    landlord, _, _, application = await _setup(client, **SHARED)
    form = await _start(client, landlord, application)
    known = form["answers"]
    assert (known["room"], known["room_surface"], known["surface"], known["start_date"]) == (1, 12, 74, START)
    # 480 € with everything in it: the landlord says which part is charges, nothing is guessed.
    assert (known["listed_total"], known["deposit"], known["charges_mode"]) == (480, 480, "forfait")
    assert "rent" not in known and "charges" not in known
    assert [room["room"] for room in form["rooms"]] == [1]  # the other one is taken


async def test_with_several_free_rooms_the_landlord_chooses(client):
    rooms = [{"surface": 12, "monthly_rent": 500}, {"surface": 10, "available_from": "2020-01-01"}]
    landlord, _, _, application = await _setup(client, **{**SHARED, "room_details": rooms})
    form = await _start(client, landlord, application)
    assert "room" not in form["answers"] and "listed_total" not in form["answers"]
    assert [(r["room"], r["listed_total"], "start_date" in r) for r in form["rooms"]] == [(1, 500, False), (2, 480, False)]


async def test_the_start_date_comes_from_the_listing(client):
    landlord, _, _, application = await _setup(client, available_from=utcnow().date() + timedelta(days=30))
    form = await _start(client, landlord, application)
    assert form["answers"]["start_date"] == START and form["rooms"] == []


async def test_the_lease_of_a_room_names_the_room(client, files):  # noqa: F811
    landlord, tenant, _, application = await _setup(client, **SHARED)
    r = await _create(client, landlord, application, _terms(**ROOM))
    assert r.status_code == 201, r.text
    lease_id = r.json()["lease_id"]
    _, text = await _read(client, tenant, lease_id)
    for words in ("44000 Nantes, chambre 1", "12 m² pour la chambre 1, dans un logement de 74 m2",
                  "1 (chambre 1), dans un logement de 4 pièces", "autres occupants : cuisine, séjour, salle d'eau",
                  "420,00 €", "60,00 € par mois", "480,00 €"):
        assert words in text, words
    r = await client.get(f"/leases/official/form?lease_id={lease_id}", headers=auth(landlord))
    assert r.json()["answers"]["room"] == 1 and [room["room"] for room in r.json()["rooms"]] == [1]


@pytest.mark.parametrize("change, words", [
    ({"room": None, "room_surface": None}, "quelle chambre"),
    ({"room": 3}, "quelle chambre"),
    ({"rent": 480, "charges": 0}, "part des charges"),
    ({"shared_rooms": ""}, "pièces partagées"),
    ({"room_surface": 80}, "plus grande que le logement"),
])
async def test_a_room_lease_that_does_not_match_its_listing_is_refused(client, files, change, words):  # noqa: F811
    landlord, _, _, application = await _setup(client, **SHARED)
    r = await _create(client, landlord, application, _terms(**{**ROOM, **change}))
    assert r.status_code == 422 and words in " ".join(r.json()["detail"]["reasons"]), r.text


async def test_a_fixed_charge_is_allowed_unfurnished_only_for_a_room(client):
    whole = _terms(lease_type="vide", charges_mode="forfait")
    assert any("forfait" in p for p in LeaseTerms(**whole).problems())
    assert not any("forfait" in p for p in LeaseTerms(**{**whole, **ROOM}).problems())


def test_the_energy_register_in_the_words_of_the_lease():
    base = dict(dpe_number="X", energy_class="D", established_date=None, valid_until=None, expired=False,
                address_line=None, assurance="HIGH")
    assert answers_from_register(DPEResult(**base, building_type="appartement", heating="individuel", hot_water="collectif",
                                           construction_year=1949, surface=25)) == {
        "building": "collectif", "heating": "individuel", "hot_water": "collective", "built": "de 1949 à 1974",
        "surface": 25, "dpe_class": "D"}
    # A mix, or nothing said: the landlord answers.
    assert answers_from_register(DPEResult(**base, heating="mixte (collectif-individuel)")) == {"dpe_class": "D"}
