"""
Shared test fixtures for the Roomivo backend test suite.

Uses TestClient with dependency overrides for get_db and get_current_user.
The DB is not created here — endpoint tests override get_db with a mock
session since the real schema uses Postgres-specific types (UUID, JSONB).
Schema/validation tests (test_config, test_auth schemas) don't need a DB at all.
"""

import os
import sys

# Add parent directory of tests/ (which is the backend/ folder containing 'app') to sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

# Set required env vars BEFORE any app imports trigger Settings() initialization
os.environ.setdefault("DATABASE_URL", "postgresql+asyncpg://test:test@localhost:5432/test_db")
os.environ.setdefault("SECRET_KEY", "test-secret-key-not-for-production")

# Monkeypatch httpx.Client to be compatible with older starlette.testclient in httpx>=0.28.0
import httpx
_orig_client_init = httpx.Client.__init__
def _patched_client_init(self, *args, **kwargs):
    app = kwargs.pop("app", None)
    _orig_client_init(self, *args, **kwargs)
    if app is not None:
        self.app = app
httpx.Client.__init__ = _patched_client_init

import uuid
from datetime import datetime
from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi.testclient import TestClient

from app.core.database import get_db, AsyncSessionLocal
from app.main import app as main_app
from app.models.user import UserRole
from app.routers.auth import get_current_user

# ─── Mock Users ───────────────────────────────────────────────────


def make_mock_user(role: str = "tenant", email: str = "test@example.com"):
    """Create a mock User object with all required attributes."""
    user = MagicMock()
    user.id = uuid.uuid4()
    user.email = email
    user.full_name = "Test User"
    user.role = UserRole(role)
    user.is_active = True
    user.email_verified = True
    user.hashed_password = "$argon2id$v=19$m=65536,t=3,p=4$I+ScU2ptzRlDaC0FoLS2Ng$FqCEMSmSbogAGkouI7YR+twSn5by1ojMvpbyy944E50"
    user.identity_verified = False
    user.employment_verified = False
    user.income_verified = False
    user.income_status = "unverified"
    user.income_data = None
    user.solvency_verified = False  # real User has a @property; mocks need a bool default
    user.situation_checked = user.funds_band = None  # same: properties, None until a check
    user.avatar_storage_key = None  # real column defaults NULL; truthy MagicMock would trip purge branches
    user.guarantor_type = None
    user.guarantor_status = user.guarantor_status_now = "unverified"
    user.guarantor_data = user.guarantor_checked_on = None
    user.visale_id = None
    user.garantme_ref = None
    user.ownership_verified = False
    user.ownership_data = None
    user.deposit_binding_data = None
    user.kbis_verified = False
    user.carte_g_verified = False
    user.trust_score = 50
    user.segment = None
    user.available_roles = ["tenant"]
    user.onboarding_status = {}
    user.onboarding_completed = False
    user.nationality = None
    user.languages = None
    user.gender = None
    user.birth_date = None
    user.bio = None
    user.first_name = None  # real column defaults NULL; MagicMock attr fails response validation
    user.profile_picture_url = None
    user.created_at = datetime.utcnow()
    user.preferences = {}
    user.contact_preferences = {"email_notifications": True}
    return user


MOCK_TENANT = make_mock_user("tenant", "tenant@test.com")
MOCK_LANDLORD = make_mock_user("landlord", "landlord@test.com")
MOCK_PROPERTY_MANAGER = make_mock_user("property_manager", "pm@test.com")
MOCK_ADMIN = make_mock_user("admin", "admin@test.com")


# ─── Mock DB Session ─────────────────────────────────────────────


def mock_get_db():
    """Yield a mock async session that won't hit a real database."""
    mock_session = MagicMock()
    mock_session.execute = AsyncMock(
        return_value=MagicMock(
            scalars=MagicMock(
                return_value=MagicMock(
                    first=MagicMock(return_value=None),
                    all=MagicMock(return_value=[]),
                )
            ),
            scalar_one_or_none=MagicMock(return_value=None),
            scalar=MagicMock(return_value="encrypted_mock_value"),
        )
    )
    mock_session.add = MagicMock()
    mock_session.commit = AsyncMock()
    mock_session.refresh = AsyncMock()
    mock_session.close = AsyncMock()
    # Mocking context manager behavior for 'async with AsyncSessionLocal() as db'
    mock_session.__aenter__ = AsyncMock(return_value=mock_session)
    mock_session.__aexit__ = AsyncMock(return_value=None)
    yield mock_session

# Create a stable mock session for direct AsyncSessionLocal() usage
_mock_session_instance = next(mock_get_db())

# Global override for direct AsyncSessionLocal() usage
import app.core.database
app.core.database.AsyncSessionLocal = MagicMock(return_value=_mock_session_instance)


# ─── Fixtures ─────────────────────────────────────────────────────


@pytest.fixture(autouse=True)
def _no_address_lookup(monkeypatch):
    """Saving a listing looks its address up outside; tests stay offline."""
    monkeypatch.setattr("app.routers.properties.geocode_address", AsyncMock(return_value=None))

@pytest.fixture
def client():
    """TestClient with mocked DB, no auth."""
    # Handle CORSSafetyNet wrapper if present
    target_app = main_app.app if hasattr(main_app, 'app') else main_app
    target_app.dependency_overrides[get_db] = mock_get_db
    target_app.dependency_overrides.pop(get_current_user, None)
    with TestClient(main_app, base_url="http://testserver/api/v1") as c:
        yield c
    target_app.dependency_overrides.clear()


@pytest.fixture
def tenant_client():
    """TestClient authenticated as a tenant."""
    target_app = main_app.app if hasattr(main_app, 'app') else main_app
    target_app.dependency_overrides[get_db] = mock_get_db
    target_app.dependency_overrides[get_current_user] = lambda: MOCK_TENANT
    with TestClient(main_app, base_url="http://testserver/api/v1") as c:
        yield c
    target_app.dependency_overrides.clear()


@pytest.fixture
def landlord_client():
    """TestClient authenticated as a landlord."""
    target_app = main_app.app if hasattr(main_app, 'app') else main_app
    target_app.dependency_overrides[get_db] = mock_get_db
    target_app.dependency_overrides[get_current_user] = lambda: MOCK_LANDLORD
    with TestClient(main_app, base_url="http://testserver/api/v1") as c:
        yield c
    target_app.dependency_overrides.clear()


@pytest.fixture
def admin_client():
    """TestClient authenticated as an admin."""
    target_app = main_app.app if hasattr(main_app, 'app') else main_app
    target_app.dependency_overrides[get_db] = mock_get_db
    target_app.dependency_overrides[get_current_user] = lambda: MOCK_ADMIN
    with TestClient(main_app, base_url="http://testserver/api/v1") as c:
        yield c
    target_app.dependency_overrides.clear()


@pytest.fixture
def pm_client():
    """TestClient authenticated as a property manager."""
    target_app = main_app.app if hasattr(main_app, 'app') else main_app
    target_app.dependency_overrides[get_db] = mock_get_db
    target_app.dependency_overrides[get_current_user] = lambda: MOCK_PROPERTY_MANAGER
    with TestClient(main_app, base_url="http://testserver/api/v1") as c:
        yield c
    target_app.dependency_overrides.clear()

@pytest.fixture
def biometric_consent_granted():
    """Patch Art. 9 consent gate open. NOT autouse — real gate behavior is
    covered in tests/test_biometric_consent.py; opt in via thin autouse shim."""
    from unittest.mock import AsyncMock, patch as _patch
    with _patch(
        "app.routers.verification._has_biometric_consent",
        new=AsyncMock(return_value=True),
    ):
        yield


@pytest.fixture
def listing_not_taken_down():
    """Patch the report take-down check to "no". The mocked session answers
    every query with the same row, which would read as an upheld report; the
    real check is covered in tests_integration/test_content_reports.py."""
    from unittest.mock import AsyncMock, patch as _patch
    with _patch(
        "app.routers.reports.listing_is_taken_down",
        new=AsyncMock(return_value=False),
    ):
        yield
