"""
What a landlord sees about an applicant: results as bands, never raw figures.

`/applications/received` carries the applicant's income band (or funds band)
and whether a guarantee certificate was checked, so the applicant card can say
"3 times the rent or more" without any document or amount leaving the server.
"""

import pytest

from tests_integration.conftest import auth, make_application, make_property, make_user

pytestmark = pytest.mark.asyncio


async def _set_user(sm, user, **fields):
    from app.models.user import User
    async with sm() as s:
        u = await s.get(User, user.id)
        for k, v in fields.items():
            setattr(u, k, v)
        await s.commit()


async def _checked_landlord(sm):
    # Applicant results reach only landlords whose identity is checked (test_applicant_privacy).
    landlord = await make_user(sm, "landlord")
    await _set_user(sm, landlord, identity_verified=True)
    return landlord


async def _received(client, landlord):
    r = await client.get("/applications/received", headers=auth(landlord))
    assert r.status_code == 200, r.text
    return r


async def test_income_band_from_intl_rail(client):
    sm = client._sessionmaker
    landlord = await _checked_landlord(sm)
    tenant = await make_user(sm, "tenant")
    await _set_user(sm, tenant, income_verified=True, income_data={
        "solvency_assurance": "MEDIUM", "solvency_ratio": ">=3.0", "income_currency": "INR",
        "solvency_reference_rent": 900,  # measured on this listing's rent
    })
    await make_application(sm, tenant, await make_property(sm, landlord, status="active"))

    r = await _received(client, landlord)
    summary = r.json()[0]["tenant"]
    assert summary["income_band"] == ">=3.0"
    assert summary["funds_band"] is None
    assert "INR" not in r.text


async def test_income_band_from_fr_2ddoc_rail(client):
    sm = client._sessionmaker
    landlord = await _checked_landlord(sm)
    tenant = await make_user(sm, "tenant")
    await _set_user(sm, tenant, identity_data={
        "solvency_assurance": "HIGH", "solvency_ratio": ">=2.5", "solvency_source": "fr_2ddoc_avis",
        "solvency_reference_rent": 900,
    })
    await make_application(sm, tenant, await make_property(sm, landlord, status="active"))

    summary = (await _received(client, landlord)).json()[0]["tenant"]
    assert summary["income_band"] == ">=2.5"


async def test_unverified_or_unknown_band_is_not_exposed(client):
    sm = client._sessionmaker
    landlord = await _checked_landlord(sm)
    tenant = await make_user(sm, "tenant")
    await _set_user(sm, tenant, income_data={"solvency_assurance": "UNVERIFIED", "solvency_ratio": "unavailable"})
    await make_application(sm, tenant, await make_property(sm, landlord, status="active"))

    summary = (await _received(client, landlord)).json()[0]["tenant"]
    assert summary["income_band"] is None


async def test_funds_band_and_guarantor_status(client):
    sm = client._sessionmaker
    landlord = await _checked_landlord(sm)
    tenant = await make_user(sm, "tenant")
    await _set_user(
        sm, tenant,
        income_data={"funds_coverage": {"funds_band": "covers_6m", "funds_source": "sponsor", "assurance": "MEDIUM", "reference_rent": 900}},
        guarantor_type="visale", guarantor_status="verified", visale_id="V123456789",
    )
    await make_application(sm, tenant, await make_property(sm, landlord, status="active"))

    r = await _received(client, landlord)
    summary = r.json()[0]["tenant"]
    assert summary["funds_band"] == "covers_6m"
    assert summary["funds_from_sponsor"] is True
    assert summary["guarantor_type"] == "visale"
    assert summary["guarantor_status"] == "verified"
    assert "V123456789" not in r.text


async def test_a_loan_approval_is_shown_whatever_the_rent_and_never_as_months(client):
    sm = client._sessionmaker
    landlord = await _checked_landlord(sm)
    tenant = await make_user(sm, "tenant")
    await _set_user(sm, tenant, income_data={"funds_coverage": {
        "funds_band": "loan_approved", "document_type": "loan_approval", "assurance": "MEDIUM", "valid_until": "2999-01-01"}})
    await make_application(sm, tenant, await make_property(sm, landlord, status="active"))

    summary = (await _received(client, landlord)).json()[0]["tenant"]
    assert summary["funds_band"] == "loan_approved"
    assert summary["band_below_listing_rent"] is False


async def test_a_student_status_is_shown_as_itself_never_as_income(client):
    sm = client._sessionmaker
    landlord = await _checked_landlord(sm)
    tenant = await make_user(sm, "tenant")
    await _set_user(sm, tenant, income_data={"situation": {"kind": "student", "checked_at": "2026-12-24"}})
    prop = await make_property(sm, landlord, status="active")
    await make_application(sm, tenant, prop)
    summary = (await _received(client, landlord)).json()[0]["tenant"]
    assert summary["situation_checked"] == "student"
    assert summary["income_verified"] is False and summary["solvency_verified"] is False


@pytest.mark.parametrize("sign_by, status, covers", [("2099-01-01", "verified", "no"), ("2020-01-01", "expired", None)])
async def test_a_guarantee_comes_with_its_deadline_and_the_rent_it_covers(client, sign_by, status, covers):
    from app.models.property import Property
    sm = client._sessionmaker
    landlord = await _checked_landlord(sm)
    tenant = await make_user(sm, "tenant")
    await _set_user(sm, tenant, guarantor_type="visale", guarantor_status="verified", guarantor_data={
        "validity_date": sign_by, "rent_limits": {"ile_de_france": 900, "large_city": 700, "elsewhere": 500}})
    prop = await make_property(sm, landlord, status="active")
    async with sm() as s:
        p = await s.get(Property, prop.id)
        p.postal_code, p.monthly_rent, p.charges = "75011", 880, 40  # the limit includes charges
        await s.commit()
    await make_application(sm, tenant, prop)
    r = await _received(client, landlord)
    summary = r.json()[0]["tenant"]
    assert (summary["guarantor_status"], summary["guarantee_covers_rent"]) == (status, covers)
    assert summary["guarantee_sign_by"] == sign_by
    assert "rent_limits" not in r.text  # the answer, never the amounts
    mine = (await client.get("/verification/status", headers=auth(tenant))).json()
    assert mine["guarantor_status"] == status
