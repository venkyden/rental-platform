"""One name rule for ID, income papers and guarantor certificates (go-live finding D4)."""

from types import SimpleNamespace

import pytest

from app.routers.properties import _landlord_trust_fields
from app.services.identity import identity_service


@pytest.mark.asyncio
@pytest.mark.parametrize("on_id, account, same", [
    ("MEHTA ARJUN", "Arjun Mehta", True),
    ("Arjun Vikas Mehta", "Arjun Mehta", True),
    ("Élodie Martin", "elodie martin", True),
    ("Jean-Pierre Dupont", "Jean Pierre Dupont", True),
    ("Maria D'Souza", "Maria D’Souza", True),
    ("VENKATARAMAYA NAIR", "Venkata Ramaya Nair", True),
    ("Suharto", "Suharto", True),
    # A relative or a namesake is somebody else.
    ("Vikas Mehta", "Arjun Mehta", False),
    ("Arjun Sharma", "Arjun Mehta", False),
    ("Vikas Mehta", "Mehta", False),
    # Words the ID does not show must not join the checked name.
    ("Arjun Mehta", "Arjun Mehta Jean Dupont", False),
    ("Unknown", "Arjun Mehta", False),
    ("Arjun Mehta", None, False),
])
async def test_id_name_must_be_the_account_holder(monkeypatch, on_id, account, same):
    # With or without the AI reader, the answer is the same.
    monkeypatch.setattr(identity_service, "ai_client", None)
    assert (await identity_service._name_check(on_id, account))["passed"] is same


@pytest.mark.parametrize("first_name, shown", [("Arjun Vikas", "Arjun Vikas"), ("Jean", "Arjun")])
def test_a_listing_never_shows_a_first_name_outside_the_checked_name(first_name, shown):
    landlord = SimpleNamespace(full_name="Arjun Vikas Mehta", first_name=first_name, identity_verified=True)
    assert _landlord_trust_fields(landlord)["landlord_first_name"] == shown
