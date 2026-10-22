"""
Nationality, gender and family situation are never stored as preferences
(Code pénal art. 225-1). Covers the onboarding endpoints and listing schemas.
"""

import uuid
from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi.testclient import TestClient

from app.core.database import get_db
from app.main import app as main_app
from app.models.property_schemas import PropertyCreate, PropertyUpdate
from app.models.user import OnboardingResponse
from app.routers.auth import get_current_user
from app.services.protected_criteria import strip_protected_criteria
from tests.conftest import make_mock_user

PROTECTED_ANSWERS = {
    "nationality": "french",
    "nationality_preference": "french",
    "gender": "female",
    "accepted_tenant_types": ["student", "family", "employee"],
    "budget": 800,
}


def _assert_clean(prefs: dict):
    for key in ("nationality", "nationality_preference", "gender"):
        assert key not in prefs, f"{key} was stored"
    assert prefs["accepted_tenant_types"] == ["student", "employee"]
    assert prefs["budget"] == 800


@pytest.fixture
def session():
    s = MagicMock()
    s.execute = AsyncMock(return_value=MagicMock(scalar_one_or_none=MagicMock(return_value=None)))
    s.add = MagicMock()
    s.commit = AsyncMock()
    s.refresh = AsyncMock()
    return s


@pytest.fixture
def landlord(session):
    user = make_mock_user("landlord", f"{uuid.uuid4()}@test.com")
    target = main_app.app if hasattr(main_app, "app") else main_app

    async def _db():
        yield session

    target.dependency_overrides[get_db] = _db
    target.dependency_overrides[get_current_user] = lambda: user
    with TestClient(main_app, base_url="http://testserver/api/v1") as client:
        yield client, user
    target.dependency_overrides.clear()


def test_update_preferences_drops_protected_criteria(landlord):
    client, user = landlord
    resp = client.put("/onboarding/preferences", json={"responses": PROTECTED_ANSWERS})
    assert resp.status_code == 200
    _assert_clean(resp.json()["preferences"])
    _assert_clean(user.preferences["landlord"])


def test_update_preferences_purges_previously_stored_criteria(landlord):
    client, user = landlord
    user.preferences = {"landlord": {"nationality_preference": "french", "budget": 800},
                        "tenant": {"gender": "male", "nationality": "fr"}}
    resp = client.put("/onboarding/preferences", json={"responses": {"accepted_tenant_types": ["family"]}})
    assert resp.status_code == 200
    assert user.preferences == {"landlord": {"budget": 800, "accepted_tenant_types": []}, "tenant": {}}


def test_complete_onboarding_drops_protected_criteria(landlord, session):
    client, user = landlord
    resp = client.post("/onboarding/complete", json={"responses": PROTECTED_ANSWERS})
    assert resp.status_code == 200
    _assert_clean(user.preferences["landlord"])
    stored = [c.args[0] for c in session.add.call_args_list if isinstance(c.args[0], OnboardingResponse)]
    assert len(stored) == 1
    _assert_clean(stored[0].responses["landlord"])


def test_complete_onboarding_cleans_existing_responses(landlord, session):
    client, user = landlord
    existing = OnboardingResponse(user_id=user.id, responses={"tenant": {"gender": "female", "budget": 1}})
    session.execute = AsyncMock(return_value=MagicMock(scalar_one_or_none=MagicMock(return_value=existing)))
    resp = client.post("/onboarding/complete", json={"responses": PROTECTED_ANSWERS})
    assert resp.status_code == 200
    assert existing.responses["tenant"] == {"budget": 1}
    _assert_clean(existing.responses["landlord"])


def test_strip_is_case_insensitive_and_recursive():
    assert strip_protected_criteria({"a": {"Nationality": "x", "b": [1]}, "Gender": "f"}) == {"a": {"b": [1]}}


def test_listing_schemas_drop_family_tenant_type():
    create = PropertyCreate(
        title="Studio near the station", property_type="apartment", bedrooms=1, address_line1="1 rue X", city="Paris",
        postal_code="75001", monthly_rent=700, accepted_tenant_types=["student", "Family"],
    )
    assert create.accepted_tenant_types == ["student"]
    assert PropertyUpdate(accepted_tenant_types=["family"]).accepted_tenant_types == []
