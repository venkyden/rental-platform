"""What the four-screen listing form sends (frontend/app/properties/new): accepted, and an emptied answer is emptied."""

import pytest

from tests_integration.conftest import auth, make_user

pytestmark = pytest.mark.asyncio

ROOM = {"surface": 0, "capacity": 1, "description": "", "bedding": "", "custom_amenities": []}
HOME = {
    "title": "Appartement meublé de 42 m² à Nantes", "description": "", "property_type": "apartment",
    "address_line1": "12 rue des Essais", "city": "Nantes", "postal_code": "44000", "country": "France",
    "latitude": None, "longitude": None, "public_transport": [], "nearby_landmarks": [], "size_sqm": 42, "bedrooms": 1,
    "furnished": True, "is_colocation": False, "room_details": [ROOM], "monthly_rent": 640.5, "charges": 50,
    "charges_included": False, "deposit": 900, "available_from": "2027-02-01", "loyer_reference": None,
    "loyer_reference_majore": None, "complement_de_loyer": None, "complement_de_loyer_justification": None,
    "agency_fee_zone": None, "agency_fee": None, "agency_inventory_fee": None, "charges_mode": None,
    "dpe_rating": None, "dpe_value": None, "ges_rating": None, "ges_value": None, "natural_risks_compliant": False,
}


async def test_the_first_two_screens_make_a_draft_that_can_be_finished_later(client):
    landlord = await make_user(client._sessionmaker, "landlord")
    made = await client.post("/properties", headers=auth(landlord), json=HOME)
    assert made.status_code == 201, made.text
    url = f"/properties/{made.json()['id']}"
    assert made.json()["status"] == "draft" and float(made.json()["monthly_rent"]) == 640.5

    # Added on the edit page: finishing the short form must not wipe it.
    await client.put(url, headers=auth(landlord), json={"amenities": ["balcony"], "floor_number": 2})
    saved = await client.put(url, headers=auth(landlord), json={
        **HOME, "deposit": None, "available_from": None, "dpe_rating": "C", "dpe_value": 139, "ges_value": 6})
    assert saved.status_code == 200, saved.text
    home = (await client.get(url, headers=auth(landlord))).json()
    assert (home["deposit"], home["available_from"], home["dpe_rating"]) == (None, None, "C")
    assert (home["amenities"], home["floor_number"], home["address_line1"]) == (["balcony"], 2, "12 rue des Essais")
