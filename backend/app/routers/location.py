"""
Property location enrichment + directions endpoints.
"""

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field

from app.models.user import User
from app.routers.auth import get_current_user
from app.services import ademe_dpe
from app.services.official_lease import answers_from_register
from app.utils.location import enrich_property_location

router = APIRouter(prefix="/location", tags=["Location"])
from app.core.rate_limit import limiter


class AddressEnrichRequest(BaseModel):
    address: str = Field(..., max_length=300)
    city: str = Field(..., max_length=100)
    postal_code: str = Field(..., max_length=20)
    country: str = Field("France", max_length=60)


@router.post("/enrich")
@limiter.limit("20/minute")  # anonymous, and every call reaches outside geocoding/POI services
async def enrich_address(request: Request, body: AddressEnrichRequest):
    """
    Geocode address and get nearby public transport and landmarks.
    Returns GPS coordinates, transit options, and nearby POIs.
    """
    result = await enrich_property_location(
        body.address, body.city, body.postal_code, body.country
    )

    return result


@router.get("/energy-certificate/{number}")
@limiter.limit("10/minute")
async def energy_certificate(request: Request, number: str, _: User = Depends(get_current_user)):
    """What the public ADEME register says of an energy certificate, to fill in a listing.
    The address lets the landlord see that it is the right home."""
    try:
        found = await ademe_dpe.lookup_dpe(number)
    except ademe_dpe.InvalidDPENumber:
        raise HTTPException(status_code=422, detail="energy_number_invalid")
    except ademe_dpe.DPENotFound:
        raise HTTPException(status_code=404, detail="energy_not_found")
    except ademe_dpe.ADEMEUnavailable:
        raise HTTPException(status_code=503, detail="energy_unavailable")
    return {
        "number": found.dpe_number, "dpe_rating": found.energy_class, "dpe_value": found.energy_use,
        "ges_rating": found.ghg_class, "ges_value": found.ghg_emissions,
        "address": found.address_line, "expired": found.expired,
        "lease": answers_from_register(found),
    }


class DirectionsRequest(BaseModel):
    origin_lat: float = Field(..., ge=-90, le=90)
    origin_lng: float = Field(..., ge=-180, le=180)
    dest_lat: float = Field(..., ge=-90, le=90)
    dest_lng: float = Field(..., ge=-180, le=180)
    mode: Literal["walking", "cycling", "driving"]


@router.post("/directions")
@limiter.limit("20/minute")
async def get_directions_route(request: Request, body: DirectionsRequest):
    """
    Walk/bike/car route + distance/duration between an origin (already
    geocoded client-side via AddressAutocomplete/Photon) and a destination
    (a property's stored coordinates). No server-side geocoding here.
    """
    from app.core.config import settings
    from app.services import ors_directions

    if not settings.ORS_API_KEY:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Directions service not configured",
        )

    try:
        result = await ors_directions.get_directions(
            body.origin_lat, body.origin_lng, body.dest_lat, body.dest_lng, body.mode,
            api_key=settings.ORS_API_KEY,
        )
    except ors_directions.InvalidMode:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid mode")
    except ors_directions.DirectionsUnavailable:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Directions temporarily unavailable",
        )

    return {
        "distance_m": result.distance_m,
        "duration_s": result.duration_s,
        "geometry": result.geometry,
    }
