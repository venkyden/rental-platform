"""
/visits/leases/generate applies the legal deposit cap, like /leases/create
(loi 89 art. 22, loi ELAN art. 25-12). It used `deposit_amount or rent * 2`,
which turned a bail mobilité's 0 into two months and never checked a typed amount.
"""
import pytest
from sqlalchemy import update

from app.models.user import User
from app.models.visits_and_leases import Lease
from tests_integration.conftest import auth, make_application, make_property, make_user

RENT = 600


async def _generate(client, lease_type, deposit=None):
    sm = client._sessionmaker
    landlord = await make_user(sm, "landlord")
    # Verified, so this also passes the identity gate added to this endpoint elsewhere.
    async with sm() as s:
        await s.execute(update(User).where(User.id == landlord.id).values(identity_verified=True))
        await s.commit()
    tenant = await make_user(sm, "tenant")
    prop = await make_property(sm, landlord)
    await make_application(sm, tenant, prop, status="approved")
    body = {"tenant_email": tenant.email, "rent_amount": RENT, "start_date": "2027-01-01", "lease_type": lease_type}
    if deposit is not None:
        body["deposit_amount"] = deposit
    r = await client.post(f"/visits/leases/generate?property_id={prop.id}", headers=auth(landlord), json=body)
    return r


async def _stored_deposit(client, r):
    lease_id = r.json()["download_url"].split("/")[2]
    async with client._sessionmaker() as s:
        return float((await s.get(Lease, lease_id)).deposit_amount)


@pytest.mark.asyncio
async def test_mobilite_zero_deposit_stays_zero(client):
    r = await _generate(client, "mobilite", 0)
    assert r.status_code == 200, r.text
    assert await _stored_deposit(client, r) == 0


@pytest.mark.asyncio
async def test_mobilite_default_is_zero(client):
    r = await _generate(client, "mobilite")
    assert r.status_code == 200, r.text
    assert await _stored_deposit(client, r) == 0


@pytest.mark.asyncio
async def test_mobilite_with_a_deposit_is_refused(client):
    r = await _generate(client, "mobilite", 300)
    assert r.status_code == 400


@pytest.mark.asyncio
async def test_vide_default_is_one_month(client):
    r = await _generate(client, "vide")
    assert r.status_code == 200, r.text
    assert await _stored_deposit(client, r) == RENT


@pytest.mark.asyncio
async def test_vide_over_one_month_is_refused(client):
    r = await _generate(client, "vide", RENT * 2)
    assert r.status_code == 400


@pytest.mark.asyncio
async def test_meuble_two_months_is_allowed(client):
    r = await _generate(client, "meuble", RENT * 2)
    assert r.status_code == 200, r.text
    assert await _stored_deposit(client, r) == RENT * 2


@pytest.mark.asyncio
async def test_unknown_type_needs_an_explicit_valid_deposit(client):
    r = await _generate(client, "colocation")
    assert r.status_code == 400


@pytest.mark.asyncio
async def test_negative_deposit_is_refused(client):
    r = await _generate(client, "vide", -500)
    assert r.status_code == 422


def test_validate_deposit_fails_closed_on_nan_and_negative():
    from app.services.lease_rules import validate_deposit
    assert validate_deposit("vide", float("nan"), RENT)
    assert validate_deposit("vide", -1, RENT)
    assert validate_deposit("vide", 100, float("nan"))
    assert validate_deposit("vide", 100, 0)
    assert validate_deposit("vide", RENT, RENT) == []
