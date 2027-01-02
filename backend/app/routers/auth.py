import logging
import time
import uuid
from datetime import timedelta
from app.core.terms import TERMS_VERSION, acceptance
from app.core.timeutils import naive_utcnow

from fastapi import APIRouter, BackgroundTasks, Depends, Form, HTTPException, Request, Response, status
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.emails import normalize_email
from app.core.database import get_db
from app.core.security import (create_access_token, create_refresh_token, get_password_hash,
                               verify_password, verify_token)
from app.models.schemas import (ForgotPasswordRequest, ForgotEmailRequest, GoogleAuthRequest,
                                ResetPasswordRequest, TermsAccept, Token, UserLogin,
                                UserRegister, UserResponse, UserUpdate,
                                ChangePasswordRequest, RequestEmailChangeRequest,
                                ConfirmEmailChangeRequest, ContactPreferencesUpdate,
                                SwitchRoleRequest)
from app.models.property import Property
from app.models.user import User
from app.services.email import email_service
from app.services.file_kind import kind_of
from app.services import admin_access
from app.services.name_lock import may_rename
from app.core.cache import cache

# Set up audit logger
logger = logging.getLogger(__name__)
audit_logger = logging.getLogger("audit")
audit_logger.setLevel(logging.INFO)
if not audit_logger.handlers:
    handler = logging.StreamHandler()
    handler.setFormatter(logging.Formatter("%(asctime)s - AUDIT - %(message)s"))
    audit_logger.addHandler(handler)

# Rate limiting
from app.core.rate_limit import client_ip, limiter

router = APIRouter(prefix="/auth", tags=["Authentication"])

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")


# ------------------------------------------------------------------
# Per-account login lockout (defence-in-depth on top of per-IP rate
# limiting). Backed by Redis so it works across instances; if Redis is
# unavailable it fails open — the IP rate limit still applies.
# ------------------------------------------------------------------
_LOCKOUT_THRESHOLD = 5
_LOCKOUT_WINDOW_SECONDS = 15 * 60


def _login_fail_key(email: str) -> str:
    return f"login_fail:{(email or '').strip().lower()}"


async def _login_failure_count(email: str) -> int:
    data = await cache.get(_login_fail_key(email))
    return int(data.get("count", 0)) if isinstance(data, dict) else 0


async def _record_login_failure(email: str) -> None:
    count = await _login_failure_count(email) + 1
    await cache.set(
        _login_fail_key(email), {"count": count}, ttl=_LOCKOUT_WINDOW_SECONDS
    )


async def _clear_login_failures(email: str) -> None:
    await cache.delete(_login_fail_key(email))


async def _is_account_locked(email: str) -> bool:
    return await _login_failure_count(email) >= _LOCKOUT_THRESHOLD


# ------------------------------------------------------------------
# Refresh-token reuse detection. Rotation alone leaves the presented token
# valid until it expires, so a stolen one keeps working. Each token's jti is
# marked spent on first use; a repeat inside the grace window (two tabs
# refreshing at once) is tolerated, a later one means two parties hold the
# token. Fails open without Redis, like the lockout above.
# ------------------------------------------------------------------
_REFRESH_REUSE_GRACE_SECONDS = 60


async def _refresh_token_replayed(payload: dict) -> bool:
    jti = payload.get("jti")
    if not jti:  # minted before reuse detection shipped
        return False
    key = f"refresh_spent:{jti}"
    spent = await cache.get(key)
    if isinstance(spent, dict):
        return time.time() - spent.get("at", 0) > _REFRESH_REUSE_GRACE_SECONDS
    if not await cache.set(key, {"at": time.time()}, ttl=settings.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 3600):
        audit_logger.warning("REFRESH_REPLAY_CHECK_UNAVAILABLE cache write failed")
    return False


# Without "stay signed in", the session ends when the browser closes or after an hour
# without activity: the website counts the hour, and the token outlives it just enough.
_IDLE_SESSION_MINUTES = 75
_LONGEST_STAY_DAYS = 30


def _start_session(response: Response, user: User, stay: bool, before: dict | None = None) -> bool:
    """Sets the refresh cookie. `before` is the token being renewed: the session keeps its id and its start."""
    before = before or {}
    stay = stay and not admin_access.is_admin_account(user)
    lifetime = timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS) if stay else timedelta(minutes=_IDLE_SESSION_MINUTES)
    token = create_refresh_token(
        {"sub": user.email, "user_id": str(user.id), "version": user.refresh_token_version, "stay": stay,
         "since": before.get("since") or time.time(), "sid": before.get("sid") or secrets.token_urlsafe(16)}, lifetime)
    # SameSite=None: the website and the API may sit on different sites. It requires Secure.
    response.set_cookie(
        key="refresh_token", value=token, httponly=True, samesite="none", secure=True,
        max_age=int(lifetime.total_seconds()) if stay else None,
        domain=settings.COOKIE_DOMAIN if settings.ENVIRONMENT == "production" else None)
    return stay


async def _user_for_token(db: AsyncSession, payload: dict):
    """The account a session token belongs to, or None.

    Tokens are bound to the account id. The email must still match: after an
    email change or erasure the address can belong to a new account, and an old
    token must not reach it.
    """
    user_id, email = payload.get("user_id"), payload.get("sub")
    if not user_id or not email:
        return None
    try:
        user = await db.get(User, uuid.UUID(str(user_id)))
    except ValueError:
        return None
    if user is None or (user.email or "").lower() != str(email).lower():
        return None
    # Ending sessions (logout, password reset, a takeover blocked at Google
    # sign-in) bumps the version; a token issued before then is dead.
    if "rtv" in payload and payload["rtv"] != user.refresh_token_version:
        return None
    return user


async def _user_for_link(db: AsyncSession, payload: dict):
    """The account a single-use emailed link belongs to; it must carry the version."""
    if "rtv" not in payload:
        return None
    return await _user_for_token(db, payload)


def _same_name(a: str | None, b: str | None) -> bool:
    return " ".join((a or "").split()).casefold() == " ".join((b or "").split()).casefold()


_NAME_LOCKED = (
    "Your name was checked against your documents and cannot be changed here. "
    "Write to contact@roomivo.eu to correct it."
)


_NAME_BEING_CHECKED = "One of your documents is being checked. Wait a minute, then change your name."


def _name_words(name: str | None) -> list[str]:
    return (name or "").replace("-", " ").casefold().split()


def _is_part_of_name(part: str, full_name: str | None) -> bool:
    """True if `part` is a run of consecutive words of `full_name` ("Marie Claire",
    "Jean-Pierre" for "Jean Pierre Dupont")."""
    words, full = _name_words(part), _name_words(full_name)
    return bool(words) and any(full[i:i + len(words)] == words for i in range(len(full) - len(words) + 1))


def _name_is_bound(user: User) -> bool:
    """True once any check has compared a document with the account's name."""
    return any((
        user.identity_verified, user.income_verified, user.employment_verified,
        user.ownership_verified, user.kbis_verified,
        user.guarantor_status == "verified", bool(user.deposit_binding_data),
        bool(user.situation_checked), bool(user.solvency_verified), bool(user.funds_band),
    ))


async def get_current_user(
    request: Request, token: str = Depends(oauth2_scheme), db: AsyncSession = Depends(get_db)
) -> User:
    """Get current authenticated user from JWT token"""
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

    payload = verify_token(token)
    if payload is None:
        raise credentials_exception

    # Only genuine access tokens may authenticate a request. Password-reset,
    # email-verification and email-change tokens are signed with the same key
    # but carry a different "type"; without this check they could be replayed
    # as Bearer credentials (token confusion).
    if payload.get("type") != "access":
        raise credentials_exception

    user = await _user_for_token(db, payload)
    if user is None or not user.is_active:
        raise credentials_exception
    if not admin_access.may_proceed(request, user):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="admin_code_required")

    return user


# Optional auth scheme — does not raise 401 when no token is present
oauth2_scheme_optional = OAuth2PasswordBearer(tokenUrl="/auth/login", auto_error=False)


async def get_current_user_optional(
    request: Request, token: str = Depends(oauth2_scheme_optional), db: AsyncSession = Depends(get_db)
) -> User | None:
    """Get current user if authenticated, otherwise return None."""
    if not token:
        return None
    try:
        payload = verify_token(token)
        if payload is None:
            return None
        if payload.get("type") != "access":
            return None
        user = await _user_for_token(db, payload)
        if user is None or not user.is_active or not admin_access.may_proceed(request, user):
            return None
        return user
    except Exception:
        # Never raise 401 here, but say why the caller is treated as anonymous.
        logger.warning("optional authentication failed", exc_info=True)
        return None


@router.post(
    "/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED
)
@limiter.limit("20/minute")  # Rate limit: 20 registrations per minute per IP
async def register(
    request: Request,
    user_data: UserRegister,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
):
    """Register a new user"""
    client_host = client_ip(request) or "unknown"
    audit_logger.info(
        f"REGISTER_ATTEMPT email={user_data.email} ip={client_host}"
    )
    # Check if user exists
    result = await db.execute(select(User).where(User.email == user_data.email))
    existing_user = result.scalar_one_or_none()

    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Email already registered"
        )

    # Create new user
    hashed_password = get_password_hash(user_data.password)
    new_user = User(
        id=uuid.uuid4(),
        email=user_data.email,
        hashed_password=hashed_password,
        full_name=user_data.full_name.strip() if user_data.full_name else None,
        # Shown on listings, so only a part of the full name is kept.
        first_name=(user_data.first_name.strip()
                    if _is_part_of_name(user_data.first_name or "", user_data.full_name) else None),
        phone=user_data.phone.strip() if user_data.phone else None,
        role=user_data.role,
        available_roles=[user_data.role],
        marketing_consent=user_data.marketing_consent,
        marketing_consent_at=naive_utcnow() if user_data.marketing_consent else None,
        terms_acceptances=[acceptance()] if user_data.adult and user_data.terms_version == TERMS_VERSION else None,
        email_verified=False,
        identity_verified=False,
        employment_verified=False,
        income_verified=False,
        income_status="unverified",
        guarantor_status="unverified",
        trust_score=0,
        onboarding_status={},
        onboarding_completed=False,
    )

    db.add(new_user)
    try:
        await db.commit()
    except IntegrityError:
        # Two concurrent registrations for the same email can both pass the
        # existence check above; the loser hits the unique constraint here.
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Email already registered"
        )
    await db.refresh(new_user)

    # Send verification email
    verification_token = create_access_token(
        data={"sub": new_user.email, "user_id": str(new_user.id), "type": "email_verification"},
        expires_delta=timedelta(hours=24),
    )
    background_tasks.add_task(
        email_service.send_verification_email,
        to_email=new_user.email,
        token=verification_token,
        full_name=new_user.full_name or "User",
    )

    audit_logger.info(f"REGISTER_SUCCESS email={new_user.email}")
    return new_user


@router.post("/login", response_model=Token)
@limiter.limit("50/minute")  # Rate limit: 50 login attempts per minute per IP
async def login(
    request: Request,
    response: Response,
    form_data: OAuth2PasswordRequestForm = Depends(),
    stay: bool = Form(False),
    db: AsyncSession = Depends(get_db),
):
    """Login and get JWT token"""
    # Addresses are stored in lowercase; normalising first also keeps the
    # lockout below from being dodged by changing the case.
    form_data.username = normalize_email(form_data.username)
    client_host = client_ip(request) or "unknown"
    audit_logger.info(
        f"LOGIN_ATTEMPT email={form_data.username} ip={client_host}"
    )

    # Per-account lockout check (defence-in-depth against credential stuffing).
    if await _is_account_locked(form_data.username):
        audit_logger.warning(
            f"LOGIN_LOCKED email={form_data.username} ip={client_host}"
        )
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many failed login attempts. Please try again in a few minutes.",
        )

    # Find user
    result = await db.execute(select(User).where(User.email == form_data.username))
    user = result.scalar_one_or_none()

    if not user or not user.hashed_password or not verify_password(form_data.password, user.hashed_password):
        await _record_login_failure(form_data.username)
        audit_logger.warning(
            f"LOGIN_FAILED email={form_data.username} ip={client_host}"
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Successful credential check — clear any accumulated failures.
    await _clear_login_failures(form_data.username)

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Account is inactive"
        )

    # Create access token
    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": user.email, "user_id": str(user.id), "rtv": user.refresh_token_version},
        expires_delta=access_token_expires,
    )

    stay = _start_session(response, user, stay)

    # Update last login
    user.last_login = naive_utcnow()
    await db.commit()

    # Get segment-based redirect
    from app.core.segment_routing import get_redirect_path, get_segment_config

    role_value = user.role.value if hasattr(user.role, "value") else user.role
    redirect_path = get_redirect_path(user.segment, role_value)
    segment_config = get_segment_config(user.segment, role=role_value)

    # Redirect users who haven't completed onboarding for their active role
    # Bypassed temporarily as requested by user
    # onboarding_status = user.onboarding_status or {}
    # role_onboarded = onboarding_status.get(role_value, False)
    # if not role_onboarded:
    #     redirect_path = "/onboarding"

    audit_logger.info(f"LOGIN_SUCCESS email={user.email} segment={user.segment}")
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "stay": stay,
        "redirect_path": redirect_path,
        "segment": user.segment,
        "segment_name": segment_config.segment_name if segment_config else None,
        "available_roles": user.available_roles or [role_value],
    }


def _require_trusted_origin(request: Request) -> None:
    """CSRF guard for the endpoints that authenticate by the refresh cookie.

    The cookie is SameSite=None (frontend and API may sit on different sites),
    so a third-party page can make the browser send it. Browsers attach Origin
    to every cross-site POST; refuse any origin we don't serve.
    """
    origin = request.headers.get("origin")
    if origin and origin not in settings.ALLOWED_ORIGINS:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Origin not allowed")


@router.post("/refresh", response_model=Token, dependencies=[Depends(_require_trusted_origin)])
async def refresh_token(
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db)
):
    """Refresh JWT access token using refresh token cookie"""
    refresh_token = request.cookies.get("refresh_token")
    if not refresh_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token missing",
        )

    payload = verify_token(refresh_token)
    if payload is None or payload.get("type") != "refresh":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token",
        )

    version = payload.get("version")
    user = await _user_for_token(db, payload)

    if not user or not user.is_active or user.refresh_token_version != version:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found, inactive, or session revoked",
        )

    if time.time() - payload.get("since", time.time()) > _LONGEST_STAY_DAYS * 24 * 3600:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session too old. Please log in again.")

    if payload.get("sid") and await cache.get(f"session_ended:{payload['sid']}"):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session ended. Please log in again.")

    if await _refresh_token_replayed(payload):
        user.refresh_token_version += 1  # revoke every session, thief's and owner's
        await db.commit()
        audit_logger.warning(f"REFRESH_TOKEN_REPLAY email={user.email}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Signed out everywhere: this session was used from another place. Please log in again.",
        )

    # Issue new access token
    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": user.email, "user_id": str(user.id), "rtv": user.refresh_token_version},
        expires_delta=access_token_expires,
    )
    
    stay = _start_session(response, user, bool(payload.get("stay")), payload)  # rotation
    
    from app.core.segment_routing import get_redirect_path, get_segment_config
    role_value = user.role.value if hasattr(user.role, "value") else user.role
    redirect_path = get_redirect_path(user.segment, role_value)
    segment_config = get_segment_config(user.segment, role=role_value)

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "stay": stay,
        "redirect_path": redirect_path,
        "segment": user.segment,
        "segment_name": segment_config.segment_name if segment_config else None,
        "available_roles": user.available_roles or [role_value],
    }


@router.post("/logout", dependencies=[Depends(_require_trusted_origin)])
async def logout(
    request: Request,
    response: Response,
    this_browser: bool = False,
    current_user: User = Depends(get_current_user_optional),
    db: AsyncSession = Depends(get_db)
):
    """Logout user and revoke sessions. `this_browser`: after an hour without activity, other devices stay in."""
    # The access token is short-lived; a tab left open longer logs out without a
    # valid one. The refresh cookie still names the session, so revoke through it
    # (other sites are refused by _require_trusted_origin).
    user = current_user
    payload = verify_token(request.cookies.get("refresh_token") or "") or {}
    if payload.get("type") != "refresh":
        payload = {}
    if user is None and payload:
        candidate = await _user_for_token(db, payload)
        if candidate and candidate.refresh_token_version == payload.get("version"):
            user = candidate
    # An admin's sign-out always ends everything: it is what cancels the emailed-code pass.
    if user and this_browser and not admin_access.is_admin_account(user):
        sid = payload.get("sid")
        ended = not payload or (sid and await cache.set(
            f"session_ended:{sid}", True, ttl=settings.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 3600))
        if ended:
            user = None
    if user:
        # Increment version to invalidate all current refresh tokens
        user.refresh_token_version += 1
        await db.commit()
        audit_logger.info(f"LOGOUT_SUCCESS email={user.email}")

    response.delete_cookie(
        key=admin_access.COOKIE, httponly=True, samesite="none", secure=True,
        domain=settings.COOKIE_DOMAIN if settings.ENVIRONMENT == "production" else None)
    response.delete_cookie(
        key="refresh_token",
        httponly=True,
        samesite="none",
        secure=True,
        domain=settings.COOKIE_DOMAIN if settings.ENVIRONMENT == "production" else None,
    )
    return {"message": "Successfully logged out"}


@router.get("/me", response_model=UserResponse)
async def get_me(current_user: User = Depends(get_current_user)):
    """Get current user profile"""
    return current_user

@router.patch("/me", response_model=UserResponse)
async def update_me(
    user_update: UserUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Update current user profile (name, bio)"""
    renaming = any(new is not None and not _same_name(new, old) for new, old in (
        (user_update.full_name, current_user.full_name), (user_update.first_name, current_user.first_name)))
    if renaming and not await may_rename(db, current_user):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=_NAME_BEING_CHECKED)
    bound = _name_is_bound(current_user)
    if bound and not (current_user.full_name or "").strip() and (user_update.full_name or "").strip():
        # Verified before a name was required (a Google account with no name):
        # take the name, and redo the identity check against it.
        current_user.identity_verified = False
        current_user.identity_status = "unverified"
        current_user.identity_data = None
        current_user.full_name = user_update.full_name.strip()
        bound = _name_is_bound(current_user)
    elif user_update.full_name is not None:
        new_name = user_update.full_name.strip()
        if bound and _same_name(new_name, current_user.full_name):
            new_name = current_user.full_name
        elif bound:
            # Checks were made against this name (identity document, tax notice,
            # guarantor certificate, deposit payee, SCI) and credentials sign
            # them; a new name would carry those results over.
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=_NAME_LOCKED)
        elif not _same_name(new_name, current_user.full_name):
            # An ID read under the old name may be waiting for its selfie: start again.
            current_user.identity_data = None
            if current_user.guarantor_type == "physical" and current_user.guarantor_status == "pending":
                # These papers were accepted as someone else's under the old name.
                current_user.guarantor_status, current_user.guarantor_data = "unverified", None
        current_user.full_name = new_name
    if user_update.first_name is not None:
        new_first = user_update.first_name.strip() or None
        # Listings show the first name next to the verified badge: it must be
        # part of the checked name (an unchanged value always saves).
        if (bound and new_first and new_first != current_user.first_name
                and not _is_part_of_name(new_first, current_user.full_name)):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=_NAME_LOCKED)
        current_user.first_name = new_first
    if user_update.bio is not None:
        current_user.bio = user_update.bio or None
    if renaming and not current_user.identity_verified:
        # Published under a checked name: offline until the new one is checked.
        await db.execute(update(Property).where(Property.landlord_id == current_user.id, Property.status == "active")
                         .values(status="archived"))

    await db.commit()
    await db.refresh(current_user)
    return current_user


@router.post("/me/terms", response_model=UserResponse)
async def accept_terms(
    body: TermsAccept,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Keep that this person accepted the terms in force and said they are 18 or over."""
    if body.version != TERMS_VERSION:
        # A page opened before the terms changed: it showed another text.
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="The terms have changed. Reload the page.")
    if not current_user.terms_accepted:
        current_user.terms_acceptances = [*(current_user.terms_acceptances or []), acceptance()]
        await db.commit()
        await db.refresh(current_user)
        audit_logger.info(f"TERMS_ACCEPTED user_id={current_user.id} version={TERMS_VERSION}")
    return current_user


@router.patch("/me/preferences")
async def update_contact_preferences(
    data: ContactPreferencesUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Update notification and contact preferences; those not named are kept."""
    current_user.contact_preferences = {
        **(current_user.contact_preferences or {}), **data.contact_preferences.model_dump(exclude_unset=True)}
    await db.commit()
    return {"status": "ok", "contact_preferences": current_user.contact_preferences}


from fastapi import UploadFile, File
from app.services.storage import storage
import os
import secrets
from io import BytesIO

@router.post("/me/avatar", response_model=UserResponse)
async def upload_avatar(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Upload and set profile picture"""
    file_ext = os.path.splitext(file.filename)[1].lower()
    allowed_extensions = {".jpg", ".jpeg", ".png", ".webp"}

    if file_ext not in allowed_extensions:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid image type")

    _MAX_AVATAR_BYTES = 5 * 1024 * 1024  # 5 MB
    content = await file.read(_MAX_AVATAR_BYTES + 1)
    if len(content) > _MAX_AVATAR_BYTES:
        raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail="Avatar must be under 5 MB")
    kind = kind_of(content)
    if kind is None or kind.extension not in allowed_extensions:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid image type")
    file_obj = BytesIO(content)
    safe_filename = f"avatar_{current_user.id}_{secrets.token_hex(4)}{kind.extension}"

    result = await storage.upload_file(
        file_data=file_obj,
        filename=safe_filename,
        content_type=kind.mime,
        folder="avatars",
    )

    # purge replaced avatar before dropping its last reference (GDPR purge parity)
    if current_user.avatar_storage_key:
        await storage.purge_object(current_user.avatar_storage_key, "avatar_reupload")

    current_user.profile_picture_url = result["url"]
    current_user.avatar_storage_key = result.get("key")
    await db.commit()
    await db.refresh(current_user)
    
    return current_user

@router.post("/change-password")
@limiter.limit("10/minute")  # old-password check is a brute-force oracle for a stolen session
async def change_password(
    request: Request,
    response: Response,
    payload: ChangePasswordRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Change password for an authenticated user"""
    if not current_user.hashed_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot change password for a Google-only account. Try resetting it instead if needed."
        )

    if not verify_password(payload.old_password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Incorrect old password"
        )

    current_user.hashed_password = get_password_hash(payload.new_password)
    # Revoke refresh tokens on every other device (same as reset-password),
    # then re-issue a fresh cookie so THIS session stays logged in.
    current_user.refresh_token_version += 1
    await db.commit()

    _start_session(response, current_user, bool((verify_token(request.cookies.get("refresh_token") or "") or {}).get("stay")))
    audit_logger.info(f"PASSWORD_CHANGE email={current_user.email} sessions_revoked=true")
    # The version bump ended this session's access token too; hand back a new one
    # so the client does not depend on the cross-site refresh cookie.
    access_token = create_access_token(
        data={"sub": current_user.email, "user_id": str(current_user.id), "rtv": current_user.refresh_token_version},
        expires_delta=timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES),
    )
    return {"message": "Password changed successfully", "access_token": access_token, "token_type": "bearer"}

@router.post("/request-email-change")
@limiter.limit("5/minute")  # password check is a brute-force oracle for a stolen session
async def request_email_change(
    request: Request,  # noqa: ARG001 — consumed by @limiter
    payload: RequestEmailChangeRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Request to change the account email. Sends a validation link to the new email."""
    # The confirmation link goes to the NEW (attacker-choosable) address, so the
    # password check below is the only barrier against a stolen access token
    # redirecting the account. Google-only accounts have no password → refuse.
    if not current_user.hashed_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This account signs in with Google; its email cannot be changed here. Set a password first via password reset.",
        )
    if not verify_password(payload.password, current_user.hashed_password):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Incorrect password")

    # Check if new email is already taken
    result = await db.execute(select(User).where(User.email == payload.new_email))
    if result.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email already in use")

    # Generate token with new email embedded
    change_token = create_access_token(
        data={"sub": current_user.email, "user_id": str(current_user.id), "rtv": current_user.refresh_token_version,
              "type": "email_change", "new_email": payload.new_email},
        expires_delta=timedelta(hours=1),
    )

    # Send confirmation email to the NEW email address
    background_tasks.add_task(
        email_service.send_email_change_verification,
        to_email=payload.new_email,
        token=change_token,
        full_name=current_user.full_name or "User",
    )

    return {"message": f"Verification link sent to {payload.new_email}"}

@router.post("/confirm-email-change")
async def confirm_email_change(
    request: ConfirmEmailChangeRequest,
    db: AsyncSession = Depends(get_db)
):
    """Verify link and update the user's email"""
    payload = verify_token(request.token)

    if payload is None or payload.get("type") != "email_change":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired token",
        )

    new_email = payload.get("new_email")

    if not new_email:
         raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Token missing new email data")

    user = await _user_for_link(db, payload)
    if not user:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired token")

    # Ensure another user hasn't claimed it in the meantime
    check_result = await db.execute(select(User).where(User.email == new_email))
    if check_result.scalar_one_or_none():
         raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email is now already in use")

    user.email = new_email
    user.email_verified = True  # Implicitly verified since they clicked the link
    # Changing the login identifier invalidates existing sessions (their access
    # tokens carry the old email as "sub"); force a fresh login.
    user.refresh_token_version += 1
    await db.commit()

    return {"message": "Email address updated successfully"}


async def _send_google_link_notice(to_email: str, password_removed: bool) -> None:
    """Tell the owner Google was linked; whoever set a password may not be them."""
    if password_removed:
        text = ("Google sign-in is now linked to your Roomivo account. The account's password was removed, "
                "because the address had never been confirmed: sign in with Google, or set a new password "
                "with \"Forgot password\".\n\nIf you did not create a Roomivo password, nothing else is needed.")
    else:
        text = ("Google sign-in is now linked to your Roomivo account. If you never set a Roomivo password "
                "yourself, reset it now with \"Forgot password\": someone else may know it.")
    await email_service.send_email(
        to_email, "Google sign-in linked to your Roomivo account", f"<p>{text.replace(chr(10)+chr(10), '</p><p>')}</p>", text
    )


@router.post("/google", response_model=Token)
@limiter.limit("20/minute")  # same budget as registration: it can create accounts
async def google_auth(
    request: Request,
    response: Response,
    auth_data: GoogleAuthRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db)
):
    """Authenticate with Google. Verifies Google ID token, finds or creates user."""
    import asyncio
    import traceback

    if not settings.GOOGLE_CLIENT_ID:
        raise HTTPException(
            status_code=status.HTTP_501_NOT_IMPLEMENTED,
            detail="Google Sign-In is not configured on the server",
        )

    # ---- Step 1: Verify Google ID token ----
    def _verify_google_token(credential: str, client_id: str):
        from google.oauth2 import id_token as google_id_token
        from google.auth.transport import requests as google_requests

        transport = google_requests.Request()
        return google_id_token.verify_oauth2_token(
            credential, transport, client_id
        )

    try:
        google_data = await asyncio.to_thread(
            _verify_google_token, auth_data.credential, settings.GOOGLE_CLIENT_ID
        )
    except ValueError as e:
        audit_logger.warning(f"GOOGLE_AUTH_INVALID_TOKEN error={e}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired Google token. Please try signing in again.",
        )
    except Exception as e:
        audit_logger.error(f"GOOGLE_AUTH_VERIFY_ERROR error={e}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Could not verify Google token. Please try again later.",
        )

    google_id = google_data.get("sub")
    email = normalize_email(google_data.get("email") or "") or None

    email_verified_raw = google_data.get("email_verified", False)
    email_verified = (
        str(email_verified_raw).lower() == "true"
        if isinstance(email_verified_raw, str)
        else bool(email_verified_raw)
    )

    if not email or not google_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Google account missing email or ID",
        )

    # ---- Step 2: Find or create user ----
    try:
        from app.models.user import UserRole
        # No role means the login page: keep the account's role.
        role_str = auth_data.role
        try:
            role_enum = UserRole(role_str or "tenant")
        except ValueError:
            role_enum = UserRole.TENANT

        result = await db.execute(select(User).where(User.google_id == google_id))
        user = result.scalar_one_or_none()

        if not user:
            # Check by email
            result = await db.execute(select(User).where(User.email == email))
            user = result.scalar_one_or_none()
            if user and not email_verified:
                # Google has not confirmed this person owns the address.
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="An account already uses this email. Sign in with your password, or reset it.",
                )
            if user and user.google_id and user.google_id != google_id:
                # The account is already linked to a different Google account.
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="This account is linked to another Google account. Sign in with that one.",
                )

        if user:
            if not user.google_id:
                user.google_id = google_id
                audit_logger.info(f"GOOGLE_LINK user_id={user.id}")
                if user.hashed_password:
                    password_removed = not user.email_verified
                    if password_removed:
                        # Nobody proved the password's owner had this mailbox; Google
                        # just proved the mailbox owner is here. End the other access.
                        user.hashed_password = None
                        user.refresh_token_version = (user.refresh_token_version or 1) + 1
                        audit_logger.info(f"GOOGLE_LINK_PASSWORD_REMOVED user_id={user.id}")
                    background_tasks.add_task(_send_google_link_notice, email, password_removed)
            if email_verified:
                user.email_verified = True

            if role_str and role_enum.value == "property_manager" and role_enum.value not in (user.available_roles or []):
                # Agency tooling is frozen: like switch-role, never unlock it here.
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Agency accounts are not available. Sign in without choosing a role.",
                )
            if role_str:
                current_roles = list(user.available_roles or ["tenant"])
                if role_enum.value not in current_roles:
                    current_roles.append(role_enum.value)
                    user.available_roles = current_roles
                    audit_logger.info(f"ROLE_UNLOCKED user_id={user.id} new_role={role_enum.value}")
                user.role = role_enum
        else:
            # Create new user
            user = User(
                email=email,
                google_id=google_id,
                full_name=None,
                role=role_enum,
                available_roles=[role_enum.value],
                email_verified=email_verified,
                hashed_password=None,
                income_verified=False,
                income_status="unverified",
                guarantor_status="unverified",
            )
            db.add(user)
            audit_logger.info(f"GOOGLE_REGISTER email={email} role={role_str}")

        if user.is_active is False:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN, detail="Account is inactive"
            )

        # Update last login
        user.last_login = naive_utcnow()
        await db.commit()
        await db.refresh(user)
    except HTTPException:
        raise
    except Exception as e:
        import traceback
        tb = traceback.format_exc()
        audit_logger.error(f"GOOGLE_AUTH_DB_ERROR email={email} google_id={google_id} error={type(e).__name__}: {str(e)}\n{tb}")
        try:
            await db.rollback()
        except Exception:
            pass
            
        # Distinguish between schema issues and other errors
        error_msg = "Account setup failed. Please try again."
        if "column" in str(e).lower() or "relation" in str(e).lower():
            error_msg = "Database schema mismatch. Please run migrations (alembic upgrade head)."
            
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=error_msg,
        )

    # ---- Step 3: Create tokens and return ----
    try:
        audit_logger.info(f"GOOGLE_LOGIN_SUCCESS email={user.email} segment={user.segment}")
        
        # Create access token
        access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
        access_token = create_access_token(
            data={"sub": user.email, "user_id": str(user.id), "rtv": user.refresh_token_version},
            expires_delta=access_token_expires,
        )

        stay = _start_session(response, user, auth_data.stay)

        # Get segment-based redirect
        from app.core.segment_routing import get_redirect_path, get_segment_config

        role_value = user.role.value if hasattr(user.role, "value") else user.role
        redirect_path = get_redirect_path(user.segment, role_value)
        segment_config = get_segment_config(user.segment, role=role_value)

        # Redirect users who haven't completed onboarding for their active role
        # Bypassed temporarily as requested by user
        # onboarding_status = user.onboarding_status or {}
        # role_onboarded = onboarding_status.get(role_value, False)
        # if not role_onboarded:
        #     redirect_path = "/onboarding"

        return {
            "access_token": access_token,
            "token_type": "bearer",
            "stay": stay,
            "redirect_path": redirect_path,
            "segment": user.segment,
            "segment_name": segment_config.segment_name if segment_config else None,
            "available_roles": user.available_roles or [role_value],
        }
    except Exception as e:
        tb = traceback.format_exc()
        audit_logger.error(f"GOOGLE_AUTH_TOKEN_ERROR email={email} error={e}\n{tb}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Login failed. Please try again.",
        )


@router.post("/forgot-email", status_code=status.HTTP_200_OK)
@limiter.limit("5/minute")
async def forgot_email(
    request: Request,
    payload: ForgotEmailRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
):
    """
    Help a user recover which email they registered with, by name + phone.

    Privacy: this endpoint must NOT reveal whether an account exists (no account
    enumeration, no PII leak). It ALWAYS returns the same generic 200 response;
    when a match is found we email the reminder to that address out-of-band. We
    never return the (even masked) address to the unauthenticated caller.
    """
    client_host = client_ip(request) or "unknown"

    # Case-insensitive search using ilike
    query = select(User).where(
        User.full_name.ilike(payload.full_name.strip()),
        User.phone == payload.phone.strip()
    )
    result = await db.execute(query)
    user = result.scalars().first()

    if user:
        background_tasks.add_task(
            email_service.send_forgot_email_reminder,
            to_email=user.email,
            full_name=user.full_name or "User",
        )
        audit_logger.info(f"FORGOT_EMAIL_MATCH ip={client_host}")
    else:
        audit_logger.info(f"FORGOT_EMAIL_NO_MATCH ip={client_host}")

    # Identical response in both branches → no enumeration signal.
    return {
        "message": (
            "If an account matches the details you provided, we've sent a "
            "reminder to its email address."
        )
    }


@router.post("/forgot-password")
@limiter.limit("5/minute")
async def forgot_password(
    request: Request,
    payload: ForgotPasswordRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
):
    """Send password reset email"""
    result = await db.execute(select(User).where(User.email == payload.email))
    user = result.scalar_one_or_none()

    # Always return success (don't reveal if email exists)
    if user:
        # Create reset token (valid for 1 hour). Binding the current
        # refresh_token_version makes the link single-use: resetting the
        # password bumps the version, invalidating this (and any other
        # outstanding) reset link.
        reset_token = create_access_token(
            data={
                "sub": user.email,
                "user_id": str(user.id),
                "type": "password_reset",
                "rtv": user.refresh_token_version,
            },
            expires_delta=timedelta(hours=1),
        )

        # Send password reset email
        background_tasks.add_task(
            email_service.send_password_reset_email,
            to_email=user.email,
            token=reset_token,
            full_name=user.full_name or "User",
        )

    return {"message": "If the email exists, a password reset link has been sent"}


@router.post("/reset-password")
@limiter.limit("10/minute")
async def reset_password(
    request: Request,  # noqa: ARG001 — consumed by @limiter
    payload: ResetPasswordRequest,
    db: AsyncSession = Depends(get_db),
):
    new_password = payload.new_password
    token_payload = verify_token(payload.token)

    if token_payload is None or token_payload.get("type") != "password_reset":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired reset token",
        )

    # Single-use and account-bound: the link names the account and the session
    # version current when it was issued. Once used (or once any other
    # session-revoking action runs), the version no longer matches.
    user = await _user_for_link(db, token_payload)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This reset link has already been used or is no longer valid",
        )

    # Update password and revoke all existing sessions / outstanding reset links.
    user.hashed_password = get_password_hash(new_password)
    user.refresh_token_version += 1
    await db.commit()

    return {"message": "Password reset successful"}


@router.get("/verify-email")
@limiter.limit("10/minute")
async def verify_email(request: Request, token: str, db: AsyncSession = Depends(get_db)):  # noqa: ARG001 — request consumed by @limiter
    """Verify email address using token"""
    payload = verify_token(token)

    if payload is None or payload.get("type") != "email_verification":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired verification token",
        )

    user = await _user_for_token(db, payload)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired verification token"
        )

    if user.email_verified:
        return {"message": "Email already verified"}

    # Verify email
    user.email_verified = True
    await db.commit()

    return {"message": "Email verified successfully"}


@router.post("/resend-verification")
@limiter.limit("3/minute")
async def resend_verification(
    request: Request,  # noqa: ARG001 — consumed by @limiter via client_ip
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Resend verification email to current user"""
    if current_user.email_verified:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Email is already verified"
        )

    # Create new verification token
    verification_token = create_access_token(
        data={"sub": current_user.email, "user_id": str(current_user.id), "type": "email_verification"},
        expires_delta=timedelta(hours=24),
    )

    # Send verification email
    background_tasks.add_task(
        email_service.send_verification_email,
        to_email=current_user.email,
        token=verification_token,
        full_name=current_user.full_name or "User",
    )

    return {"message": "Verification email sent"}


@router.get("/me/segment-config")
async def get_my_segment_config(current_user: User = Depends(get_current_user)):
    """Get the current user's segment configuration with features and quick actions"""
    from app.core.segment_routing import (COMMON_FEATURES, get_all_features,
                                          get_redirect_path,
                                          get_segment_config)

    role_value = current_user.role.value if hasattr(current_user.role, "value") else current_user.role
    config = get_segment_config(current_user.segment, role=role_value)
    redirect_path = get_redirect_path(current_user.segment, role_value)

    return {
        "segment": config.segment,
        "segment_name": config.segment_name,
        "segment_type": config.segment_type,
        "dashboard_path": redirect_path,
        # Feature sets
        "common_features": COMMON_FEATURES,
        "segment_features": config.features,
        "all_features": get_all_features(current_user.segment, role=role_value),
        # UI config
        "quick_actions": config.quick_actions,
        "settings": config.settings,
        # User verification status (for common features)
        "verification_status": {
            "id_verified": current_user.identity_verified,
            "email_verified": current_user.email_verified,
            "employment_verified": current_user.employment_verified,
            "onboarding_completed": current_user.onboarding_completed,
        },
    }


@router.post("/switch-role")
async def switch_role(
    request: SwitchRoleRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Switch the active role for a multi-role user.
    Returns a fresh access token bound to the new role context."""
    from app.models.user import UserRole
    from app.core.segment_routing import get_redirect_path, get_segment_config

    target_role_str = request.role
    # A copy: a JSON column only saves when it is given a new object.
    current_roles = list(current_user.available_roles or [])

    # Validate the role exists and is unlocked
    try:
        target_role_enum = UserRole(target_role_str)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid role: {target_role_str}",
        )

    if target_role_str not in current_roles:
        # Auto-unlock standard roles for existing users
        # property_manager is agency tooling (FROZEN per 2026-07-04 verdicts) —
        # never auto-unlock it; admin grants it explicitly.
        if target_role_str in ["tenant", "landlord"]:
            current_roles.append(target_role_str)
            current_user.available_roles = current_roles
            # We don't commit yet, we'll commit below
        else:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Role '{target_role_str}' is restricted and cannot be auto-unlocked.",
            )

    # Switch the active role
    current_user.role = target_role_enum
    await db.commit()
    await db.refresh(current_user)

    # Generate a fresh JWT token
    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": current_user.email, "user_id": str(current_user.id), "rtv": current_user.refresh_token_version},
        expires_delta=access_token_expires,
    )

    # Compute redirect path based on onboarding status for the new role
    # Bypassed temporarily as requested by user
    # onboarding_status = current_user.onboarding_status or {}
    # role_onboarded = onboarding_status.get(target_role_str, False)
    #
    # if not role_onboarded:
    #     redirect_path = "/onboarding"
    # else:
    role_value = current_user.role.value if hasattr(current_user.role, "value") else current_user.role
    redirect_path = get_redirect_path(current_user.segment, role_value)

    segment_config = get_segment_config(current_user.segment, role=target_role_str)

    audit_logger.info(f"ROLE_SWITCH email={current_user.email} new_role={target_role_str}")

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "redirect_path": redirect_path,
        "active_role": target_role_str,
        "available_roles": current_roles,
        "segment": current_user.segment,
        "segment_name": segment_config.segment_name if segment_config else None,
    }
