"""A landlord sees an applicant's income band only when it was measured against
at least this listing's rent, and never for a listing that was deleted."""
import pytest

from app.models.property import Property
from app.models.user import User
from tests_integration.conftest import auth, make_application, make_property, make_user

pytestmark = pytest.mark.asyncio

BANDED = {"solvency_assurance": "MEDIUM", "solvency_ratio": ">=3.0", "solvency_reference_rent": 900}


async def _set(sm, user, **fields):
    async with sm() as s:
        u = await s.get(User, user.id)
        for k, v in fields.items():
            setattr(u, k, v)
        await s.commit()


async def _band_for(client, reference_rent, listing_rent):
    sm = client._sessionmaker
    landlord = await make_user(sm, "landlord")
    await _set(sm, landlord, identity_verified=True)
    tenant = await make_user(sm, "tenant")
    data = {k: v for k, v in BANDED.items() if k != "solvency_reference_rent"}
    if reference_rent is not None:
        data["solvency_reference_rent"] = reference_rent
    await _set(sm, tenant, income_verified=True, income_data=data)
    prop = await make_property(sm, landlord, status="active")
    async with sm() as s:
        (await s.get(Property, prop.id)).monthly_rent = listing_rent
        await s.commit()
    await make_application(sm, tenant, prop)
    (row,) = (await client.get("/applications/received", headers=auth(landlord))).json()
    return row["tenant"]


async def test_band_shown_when_measured_on_at_least_this_rent(client):
    t = await _band_for(client, reference_rent=900, listing_rent=850)
    assert t["income_band"] == ">=3.0" and t["band_below_listing_rent"] is False


async def test_band_withheld_when_measured_on_a_lower_rent(client):
    t = await _band_for(client, reference_rent=100, listing_rent=850)
    assert t["income_band"] is None and t["band_below_listing_rent"] is True
    assert t["income_verified"] is True  # the check still counts, the band does not


async def test_band_without_a_recorded_rent_is_withheld(client):
    t = await _band_for(client, reference_rent=None, listing_rent=850)
    # Withheld, and not described as "checked for a lower rent": nobody knows.
    assert t["income_band"] is None and t["band_below_listing_rent"] is False


async def test_cents_in_the_listing_rent_do_not_hide_the_band(client):
    t = await _band_for(client, reference_rent=850, listing_rent=850.50)
    assert t["income_band"] == ">=3.0" and t["band_below_listing_rent"] is False


async def test_applications_on_deleted_listings_are_not_listed(client):
    sm = client._sessionmaker
    landlord = await make_user(sm, "landlord")
    prop = await make_property(sm, landlord, status="active")
    await make_application(sm, await make_user(sm, "tenant"), prop)
    async with sm() as s:
        (await s.get(Property, prop.id)).status = "deleted"
        await s.commit()
    assert (await client.get("/applications/received", headers=auth(landlord))).json() == []
