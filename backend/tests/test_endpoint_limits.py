"""Open endpoints are rate limited and size-bounded (2026-12-09 scan).

/location/enrich (anonymous, drives geocoding and POI calls), /auth/google and
/feedback (anonymous, free-text message) had no per-IP limit, and a feedback
message had no maximum length.
"""

from unittest.mock import AsyncMock, patch

import pytest

from app.core.rate_limit import limiter


@pytest.fixture(autouse=True)
def _fresh_limits():
    limiter.reset()
    yield
    limiter.reset()


def _statuses(n, call):
    return [call().status_code for _ in range(n)]


def test_location_enrich_is_rate_limited(client):
    body = {"address": "1 rue X", "city": "Nantes", "postal_code": "44000"}
    with patch("app.routers.location.enrich_property_location", new=AsyncMock(return_value={})):
        statuses = _statuses(21, lambda: client.post("/location/enrich", json=body))
    assert statuses[:20] == [200] * 20
    assert statuses[20] == 429


def test_location_enrich_bounds_its_fields(client):
    body = {"address": "x" * 1000, "city": "Nantes", "postal_code": "44000"}
    assert client.post("/location/enrich", json=body).status_code == 422


def test_google_sign_in_is_rate_limited(client):
    statuses = _statuses(21, lambda: client.post("/auth/google", json={"credential": "not-a-google-token"}))
    assert 429 not in statuses[:20]
    assert statuses[20] == 429


def test_feedback_is_rate_limited_and_bounded(client):
    with patch("app.routers.feedback.feedback_service.submit_feedback", new=AsyncMock(return_value={"ok": True})):
        assert client.post("/feedback/", json={"category": "ux", "message": "x" * 2001}).status_code == 422
        statuses = _statuses(6, lambda: client.post("/feedback/", json={"category": "ux", "message": "hello there"}))
    assert statuses[:5] == [201] * 5
    assert statuses[5] == 429
