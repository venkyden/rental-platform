"""The suggested description says only what the landlord entered."""
from unittest.mock import MagicMock, patch

import pytest

from app.core.config import settings
from app.models.property_schemas import DescriptionGenerationRequest
from app.services.listing_text import plain_description, suggest_description

STREET = "15 Rue de Vaugirard"
HOME = {
    "property_type": "apartment", "address": STREET, "postal_code": "44000", "city": "Nantes", "size_sqm": 31.5,
    "bedrooms": 1, "bathrooms": 1, "furnished": True, "monthly_rent": 640, "amenities": ["balcony", "elevator"],
    "custom_amenities": ["Hamac"], "public_transport": ["🚊 Commerce — 250m"], "nearby_landmarks": ["🥖 Boulangerie — 90m"],
}


def home(**changes) -> DescriptionGenerationRequest:
    return DescriptionGenerationRequest(**{**HOME, "language": "fr", **changes})


def test_plain_text_in_french():
    assert plain_description(home()) == (
        "Appartement meublé de 31,5 m² à Nantes, avec 1 chambre et 1 salle de bain.\n\n"
        "Équipements : balcon, ascenseur, Hamac.\n\n"
        "Transports à proximité : Commerce.\n\n"
        "À proximité : Boulangerie.")


def test_plain_text_in_english():
    assert plain_description(home(language="en", bedrooms=2, furnished=False, public_transport=[], nearby_landmarks=[])) == (
        "Unfurnished apartment, 31.5 m², in Nantes, with 2 bedrooms and 1 bathroom.\n\nAmenities: balcony, elevator, Hamac.")


def test_nothing_is_said_about_what_was_left_empty():
    bare = DescriptionGenerationRequest(property_type="studio", language="fr", size_sqm=0, bedrooms=0)
    assert plain_description(bare) == "Studio."


async def ask(answer, **changes):
    """The suggestion, and what the model was sent."""
    client = MagicMock()
    client.models.generate_content.return_value.text = answer
    with patch.object(settings, "GEMINI_API_KEY", "key"), patch("google.genai.Client", return_value=client):
        text = await suggest_description(home(**changes))
    return text, str(client.models.generate_content.call_args)


@pytest.mark.asyncio
async def test_the_model_never_gets_the_street_rent_or_distances():
    good = "Cet appartement meublé de 31,5 m² se trouve à Nantes. Il a une chambre, un balcon et un ascenseur."
    text, sent = await ask(good)
    assert text == good
    assert "Nantes" in sent
    for private in (STREET, "Vaugirard", "44000", "640", "250", "90m"):
        assert private not in sent


@pytest.mark.asyncio
@pytest.mark.parametrize("answer", [
    "Magnifique appartement à Nantes.",       # a quality nobody gave
    "Appartement au cœur de Nantes.",
    "Appartement à Nantes, à 5 minutes du tram.",  # a figure nobody gave
    "Idéal pour un jeune couple, à Nantes.",
    "",
    None,
])
async def test_an_answer_that_invents_something_is_replaced(answer):
    text, _ = await ask(answer)
    assert text == plain_description(home())


@pytest.mark.asyncio
async def test_the_landlords_own_words_may_be_used():
    answer = "Appartement meublé à Nantes, avec une cuisine moderne."
    text, _ = await ask(answer, custom_amenities=["Cuisine moderne"])
    assert text == answer


@pytest.mark.asyncio
async def test_plain_text_when_the_model_fails():
    with patch.object(settings, "GEMINI_API_KEY", "key"), patch("google.genai.Client", side_effect=RuntimeError("quota")):
        assert await suggest_description(home()) == plain_description(home())
    with patch.object(settings, "GEMINI_API_KEY", None):
        assert await suggest_description(home()) == plain_description(home())


def test_a_long_run_of_spaces_in_a_place_is_handled_at_once():
    from time import perf_counter

    from app.services.listing_privacy import names_only

    start = perf_counter()
    assert names_only(["Gare" + " " * 40_000 + "Sud", "Tram 1  -  350 m"]) == ["Gare Sud", "Tram 1"]
    assert perf_counter() - start < 1


@pytest.mark.parametrize("field, value", [
    ("city", "x" * 2001), ("property_type", "x" * 2001), ("nearby_landmarks", ["x" * 2001]),
    ("public_transport", ["Tram"] * 51), ("custom_amenities", ["x" * 2001]), ("amenities", ["x"] * 51),
])
def test_a_description_is_asked_for_with_short_facts_only(field, value):
    with pytest.raises(ValueError):
        DescriptionGenerationRequest(**{"property_type": "studio", field: value})
