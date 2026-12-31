"""
Real-Postgres integration test harness (separate from the mock-based `tests/`).

Runs against a dedicated DB (roomivo_test by default). Each test gets a clean
schema (TRUNCATE) and a real async session injected into the app via the
`get_db` dependency override, so authorization, transactions and DB-level
constraints/locks are exercised for real.

Run:  cd backend && DATABASE_URL=... pytest tests_integration/ -q
"""

import os
import uuid

os.environ.setdefault(
    "DATABASE_URL", "postgresql+asyncpg://127.0.0.1:5432/roomivo_test"
)
os.environ.setdefault("SECRET_KEY", "test-secret-key-at-least-32-characters-long-aaaa")
os.environ.setdefault("ENVIRONMENT", "test")

import pytest
import pytest_asyncio
import httpx
from httpx import ASGITransport
from sqlalchemy import text
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine, AsyncSession
from sqlalchemy.pool import NullPool

from app.main import app as asgi_app, fastapi_app
from app.core.database import get_db
from app.core.security import create_access_token, get_password_hash
from app.models.user import User
from app.services import admin_access
from app.models.property import Property
from app.models.application import Application
from app.models.visits_and_leases import VisitSlot

TEST_URL = os.environ["DATABASE_URL"]

_TABLES = (
    "credentials, applications, properties, visit_slots, leases, conversations, messages, "
    "disputes, inventories, inventory_items, notifications, "
    "documents, saved_properties, property_media, "
    "property_media_sessions, users"
)


@pytest_asyncio.fixture
async def engine():
    eng = create_async_engine(TEST_URL, poolclass=NullPool)
    try:
        yield eng
    finally:
        await eng.dispose()


@pytest_asyncio.fixture
async def sessionmaker_(engine):
    return async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


def _all_app_limiters():
    """Every slowapi Limiter instance living at module level anywhere in app.*.

    Importing app.main pulls in every router, so after that the set of loaded
    app modules is complete. Matching on type rather than on the name
    ``limiter`` also catches instances bound to any other name.
    """
    import sys

    import app.main  # noqa: F401 — ensure every router module is loaded
    from slowapi import Limiter

    found = {}
    for name, module in list(sys.modules.items()):
        if module is None or not (name == "app" or name.startswith("app.")):
            continue
        for value in vars(module).values():
            if isinstance(value, Limiter):
                found[id(value)] = value
    return list(found.values())


@pytest.fixture(autouse=True)
def _disable_rate_limiter():
    """Per-IP rate limits would trip during a full suite run from a single test
    IP. Routers share app.core.rate_limit.limiter, but instances are
    discovered rather than listed so a stray per-router Limiter is still
    disabled — a missed one is exactly what let verification.py's
    identity-upload limit start failing unrelated tests. Disable for tests;
    production keeps it."""
    limiters = _all_app_limiters()
    previous = [lim.enabled for lim in limiters]
    for lim in limiters:
        lim.enabled = False
    yield
    for lim, was_enabled in zip(limiters, previous):
        lim.enabled = was_enabled


@pytest.fixture(autouse=True)
def _no_address_lookup(monkeypatch):
    """Saving a listing looks its address up outside; tests stay offline."""
    async def nowhere(*args, **kwargs):
        return None
    monkeypatch.setattr("app.routers.properties.geocode_address", nowhere)


@pytest_asyncio.fixture
async def client(engine, sessionmaker_):
    # Clean slate
    async with engine.begin() as conn:
        await conn.execute(text(f"TRUNCATE {_TABLES} RESTART IDENTITY CASCADE"))

    async def _get_db():
        async with sessionmaker_() as session:
            try:
                yield session
                await session.commit()
            except Exception:
                await session.rollback()
                raise

    fastapi_app.dependency_overrides[get_db] = _get_db
    transport = ASGITransport(app=asgi_app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test/api/v1") as c:
        c._sessionmaker = sessionmaker_  # expose for data setup
        yield c
    fastapi_app.dependency_overrides.pop(get_db, None)


# ── data helpers ──────────────────────────────────────────────────────────

async def make_user(sm, role="tenant", email=None, biometric_consent=True) -> User:
    email = email or f"{role}_{uuid.uuid4().hex[:8]}@test.com"
    async with sm() as s:
        u = User(
            id=uuid.uuid4(),
            email=email,
            hashed_password=get_password_hash("Passw0rd!23"),
            role=role,
            full_name=f"{role.title()} User",
            bio=f"A default bio for the {role} test user.",
            is_active=True,
            email_verified=True,
            trust_score=50,
        )
        s.add(u)
        await s.commit()
        # Selfie endpoints 403 without a recorded Art. 9 consent; seed one by
        # default so flow tests pass. Pass biometric_consent=False to test the
        # gate itself (test_biometric_consent_gate_403_without_consent).
        if biometric_consent:
            from app.models.biometric_consent import (
                BIOMETRIC_CONSENT_VERSION, BiometricConsent)
            s.add(BiometricConsent(
                user_id=u.id, consent_version=BIOMETRIC_CONSENT_VERSION))
            await s.commit()
        await s.refresh(u)
        return u


async def make_property(sm, landlord, status=None) -> Property:
    """Create a property. ``status`` defaults to the model default (draft);
    pass ``status="active"`` for anything that applies to it — only an active
    listing accepts applications."""
    async with sm() as s:
        p = Property(
            id=uuid.uuid4(),
            landlord_id=landlord.id,
            title="Test Flat",
            address_line1="1 rue de Test",
            city="Nantes",
            postal_code="44000",
            bedrooms=2,
            monthly_rent=900,
        )
        if status is not None:
            p.status = status
        s.add(p)
        await s.commit()
        await s.refresh(p)
        return p


async def make_slot(sm, prop, landlord) -> VisitSlot:
    from datetime import timedelta
    from app.core.timeutils import utcnow

    async with sm() as s:
        slot = VisitSlot(
            id=uuid.uuid4(),
            property_id=prop.id,
            landlord_id=landlord.id,
            start_time=utcnow() + timedelta(days=1),
            end_time=utcnow() + timedelta(days=1, hours=1),
            is_booked=False,
        )
        s.add(slot)
        await s.commit()
        await s.refresh(slot)
        return slot


async def make_application(sm, tenant, prop, status="pending") -> Application:
    async with sm() as s:
        a = Application(
            id=uuid.uuid4(),
            tenant_id=tenant.id,
            property_id=prop.id,
            status=status,
        )
        s.add(a)
        await s.commit()
        await s.refresh(a)
        return a


def auth(user) -> dict:
    token = create_access_token(data={"sub": user.email, "user_id": str(user.id)})
    headers = {"Authorization": f"Bearer {token}"}
    if admin_access.is_admin_account(user):  # as if they had typed the emailed code
        headers["Cookie"] = f"{admin_access.COOKIE}={admin_access.new_pass(user)}"
    return headers


@pytest.fixture
def fake_cache(monkeypatch):
    """In-memory async cache so what is kept is observable and isolated."""
    from app.core import cache as cache_mod
    store: dict = {}

    async def _get(k):
        return store.get(k)

    async def _set(k, v, ttl=300):
        store[k] = v
        return True

    async def _delete(k):
        store.pop(k, None)
        return True

    monkeypatch.setattr(cache_mod.cache, "get", _get)
    monkeypatch.setattr(cache_mod.cache, "set", _set)
    monkeypatch.setattr(cache_mod.cache, "delete", _delete)
    return store
