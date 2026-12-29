"""Sign-up asks for given names and surname apart (go-live finding D4)."""

import pytest
from sqlalchemy import select

from app.models.user import User

pytestmark = pytest.mark.asyncio

PASSWORD = "StrongPass123!"


@pytest.mark.parametrize("sent, stored", [
    ("Arjun Vikas", "Arjun Vikas"),
    (None, None),
    ("Somebody", None),  # shown on listings, so it must be part of the name
])
async def test_signup_keeps_given_names(client, sent, stored):
    body = {"email": "arjun@example.com", "password": PASSWORD, "full_name": "Arjun Vikas Mehta", "role": "tenant"}
    r = await client.post("/auth/register", json={**body, **({"first_name": sent} if sent else {})})
    assert r.status_code in (200, 201), r.text
    async with client._sessionmaker() as s:
        user = (await s.execute(select(User).where(User.email == "arjun@example.com"))).scalar_one()
    assert (user.full_name, user.first_name) == ("Arjun Vikas Mehta", stored)
