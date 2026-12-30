"""A map service that doesn't answer is not the same as a home with nothing around it."""

from unittest.mock import AsyncMock, MagicMock, patch

import httpx
import pytest

from app.services.listing_privacy import _names_only
from app.utils import location


@pytest.fixture(autouse=True)
def _empty_caches():
    location._GEOCODE_CACHE.clear()
    location._POI_CACHE.clear()
    yield
    location._GEOCODE_CACHE.clear()
    location._POI_CACHE.clear()


def _answer(payload):
    return MagicMock(status_code=200, json=MagicMock(return_value=payload))


ADDRESS = ("12 rue des Essais", "Nantes", "44000")
FOUND = _answer([{"lat": "47.21", "lon": "-1.55"}])


@pytest.mark.asyncio
async def test_an_outage_is_said_and_not_remembered():
    get = AsyncMock(return_value=FOUND)
    with patch.object(httpx.AsyncClient, "get", get):
        with patch.object(httpx.AsyncClient, "post", AsyncMock(side_effect=httpx.ConnectTimeout("down"))):
            res = await location.enrich_property_location(*ADDRESS)
        assert res["success"] is True
        assert res["places_available"] is False
        stop = {"elements": [{"type": "node", "lat": 47.21, "lon": -1.55,
                              "tags": {"railway": "tram_stop", "name": "Commerce"}}]}
        with patch.object(httpx.AsyncClient, "post", AsyncMock(return_value=_answer(stop))):
            res = await location.enrich_property_location(*ADDRESS)
    assert res["places_available"] is True
    assert "Commerce" in res["public_transport"][0]


@pytest.mark.asyncio
async def test_an_empty_neighbourhood_is_an_answer():
    with patch.object(httpx.AsyncClient, "get", AsyncMock(return_value=FOUND)), \
            patch.object(httpx.AsyncClient, "post", AsyncMock(return_value=_answer({"elements": []}))):
        res = await location.enrich_property_location(*ADDRESS)
    assert res["places_available"] is True
    assert res["public_transport"] == []


@pytest.mark.asyncio
async def test_an_address_lookup_that_failed_is_tried_again():
    with patch.object(httpx.AsyncClient, "get", AsyncMock(side_effect=httpx.ConnectTimeout("down"))):
        assert await location.geocode_address(*ADDRESS) is None
    with patch.object(httpx.AsyncClient, "get", AsyncMock(return_value=FOUND)):
        assert await location.geocode_address(*ADDRESS) == (47.21, -1.55)


def test_no_spelling_of_a_distance_gets_through():
    places = ["🚊 Commerce — 250m", "🚊 Bouffay - 1.2 KM", "🚌 Gare, 300 mètres", "🏫 École (5 min)",
              "🚇 Ligne 4", "🏫 École (Line 12)"]
    assert _names_only(places) == sorted(["🚊 Commerce", "🚊 Bouffay", "🚇 Ligne 4", "🏫 École (Line 12)"])
