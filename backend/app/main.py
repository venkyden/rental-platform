import logging
import os

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.types import ASGIApp, Receive, Scope, Send

from app.core.config import settings

logger = logging.getLogger(__name__)
import app.models


# ------------------------------------------------------------------
# Sentry (optional)
# ------------------------------------------------------------------
try:
    import sentry_sdk

    if settings.SENTRY_DSN:
        sentry_sdk.init(
            dsn=settings.SENTRY_DSN,
            environment=settings.ENVIRONMENT,
            traces_sample_rate=0.1 if settings.ENVIRONMENT == "production" else 1.0,
            send_default_pii=False,
            # A request or a variable can hold a bank account, a code or a password.
            include_local_variables=False,
            max_request_body_size="never",
        )
        logger.info(f"Sentry initialized for {settings.ENVIRONMENT}")
except ImportError:
    pass

# ------------------------------------------------------------------
# Rate limiting (optional — only if slowapi is installed)
# ------------------------------------------------------------------
try:
    from slowapi import _rate_limit_exceeded_handler
    from slowapi.errors import RateLimitExceeded

    from app.core.rate_limit import limiter
    RATE_LIMITING_ENABLED = True
except ImportError:
    limiter = None
    RATE_LIMITING_ENABLED = False

# ------------------------------------------------------------------
# Encryption & Privacy
# ------------------------------------------------------------------
from app.utils.encryption import encryption_service
if encryption_service.mode == "secure":
    logger.info("🔐 Encryption Service: SECURE (MASTER_ENCRYPTION_KEY set)")
elif encryption_service.mode == "fallback":
    logger.warning("⚠️ Encryption Service: FALLBACK (Deriving from SECRET_KEY). Set MASTER_ENCRYPTION_KEY for production.")
else:
    logger.critical("🚨 Encryption Service: EPHEMERAL (Keys will change on restart). DATA LOSS IMMINENT.")

# ------------------------------------------------------------------
# FastAPI app & Starlette 1.0.0 Compatibility Patch
# ------------------------------------------------------------------
import starlette.routing
from typing import Any

# FastAPI 0.109.0 expects on_startup/on_shutdown in Router, but Starlette 1.0.0 removed them.
import fastapi.routing
_original_router_init = starlette.routing.Router.__init__
def _patched_router_init(self: Any, *args: Any, **kwargs: Any) -> None:
    kwargs.pop("on_startup", None)
    kwargs.pop("on_shutdown", None)
    _original_router_init(self, *args, **kwargs)
starlette.routing.Router.__init__ = _patched_router_init

# Also ensure APIRouter has these attributes as empty lists for compatibility
if not hasattr(fastapi.routing.APIRouter, "on_startup"):
    setattr(fastapi.routing.APIRouter, "on_startup", [])
if not hasattr(fastapi.routing.APIRouter, "on_shutdown"):
    setattr(fastapi.routing.APIRouter, "on_shutdown", [])

_API_PAGES = settings.ENVIRONMENT != "production"  # the list of every route is for developers
fastapi_app = FastAPI(
    title="Roomivo API",
    description="Roomivo API",
    version="1.0.0",
    docs_url="/docs" if _API_PAGES else None,
    redoc_url="/redoc" if _API_PAGES else None,
    openapi_url="/openapi.json" if _API_PAGES else None,
)

if RATE_LIMITING_ENABLED:
    fastapi_app.state.limiter = limiter
    fastapi_app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# ------------------------------------------------------------------
# CORS middleware (standard layer)
# ------------------------------------------------------------------
fastapi_app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept", "Origin", "X-Requested-With"],
    expose_headers=["Content-Disposition"],
    max_age=600,
)


from fastapi.exceptions import RequestValidationError

@fastapi_app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    # Log to the application logger only — never write to the app server disk
    # in the request path (blocking I/O + grows an untracked artifact file).
    # Field, rule and reason only: "input" can hold a password, and "ctx" can hold
    # an exception, which JSON can't carry (it turned this answer into a 500).
    errors = [{k: e[k] for k in ("type", "loc", "msg")} for e in exc.errors()]
    logger.warning("Validation error on %s %s: %s", request.method, request.url.path, errors)
    return JSONResponse(status_code=422, content={"detail": errors})


# ------------------------------------------------------------------
# Security Headers Middleware
# ------------------------------------------------------------------
@fastapi_app.middleware("http")
async def add_security_headers(request: Request, call_next):
    try:
        response = await call_next(request)
    except Exception as e:
        # If an exception happens here, the exception handler will catch it.
        # We don't want to double-handle, but we need to ensure the final response
        # eventually gets these headers.
        raise e
        
    # Allow Google Auth popups to postMessage back to the opener window while
    # still isolating our browsing context. 'same-origin-allow-popups' is the
    # correct value for Google Identity Services (unlike 'unsafe-none', which
    # disables isolation entirely and exposes us to cross-origin attacks).
    response.headers["Cross-Origin-Opener-Policy"] = "same-origin-allow-popups"
    response.headers["Cross-Origin-Resource-Policy"] = "cross-origin"

    # Core security headers
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = (
        "accelerometer=(), autoplay=(self), camera=(self), display-capture=(self), "
        "encrypted-media=(self), fullscreen=(self), geolocation=(self), gyroscope=(), "
        "magnetometer=(), microphone=(self), midi=(), payment=(), usb=()"
    )

    # Responses carry identity, solvency and credential state: never let a
    # browser, proxy or CDN store them. A route that sets its own policy keeps it.
    if "cache-control" not in response.headers:
        response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, proxy-revalidate"
        response.headers["Pragma"] = "no-cache"
        response.headers["Expires"] = "0"

    # HSTS only in production (avoid pinning HTTPS on local http dev).
    if settings.ENVIRONMENT == "production":
        response.headers["Strict-Transport-Security"] = (
            "max-age=31536000; includeSubDomains; preload"
        )

    # CSP for Google Identity Services (GSI). 'unsafe-eval' removed — GSI does
    # not require it; 'unsafe-inline' retained for inline bootstrap scripts
    # (nonce-based hardening tracked in the backlog).
    response.headers["Content-Security-Policy"] = (
        "default-src 'self'; "
        "base-uri 'self'; "
        "frame-ancestors 'none'; "
        "object-src 'none'; "
        "script-src 'self' 'unsafe-inline' https://accounts.google.com https://*.google.com https://cdn.jsdelivr.net; "
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net; "
        "img-src 'self' data: https:; "
        "font-src 'self' https://fonts.gstatic.com data:; "
        "connect-src 'self' https://accounts.google.com https://*.google.com; "
        "frame-src https://accounts.google.com https://*.google.com;"
    )
    return response



# ------------------------------------------------------------------
# Global exception handler
# ------------------------------------------------------------------
from starlette.exceptions import HTTPException as StarletteHTTPException

@fastapi_app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request: Request, exc: StarletteHTTPException):
    from app.core.config import settings
    origin = request.headers.get("origin")
    allow_origin = "*"
    if origin and origin in settings.ALLOWED_ORIGINS:
        allow_origin = origin
    elif settings.ENVIRONMENT == "production":
        allow_origin = "https://roomivo.eu"
    else:
        allow_origin = "http://localhost:3000"

    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.detail},
        headers={
            "Access-Control-Allow-Origin": allow_origin,
            "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS, PATCH",
            "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Requested-With, Accept, Language",
            "Access-Control-Allow-Credentials": "true",
            "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
            "Cross-Origin-Resource-Policy": "cross-origin",
        }
    )


@fastapi_app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error(
        f"Unhandled exception on {request.method} {request.url.path}: {exc}",
        exc_info=True,
    )
    
    # Manually add CORS headers to the error response to prevent "Network Error" in browser
    # when the standard CORSMiddleware is bypassed or fails.
    from app.core.config import settings
    origin = request.headers.get("origin")
    allow_origin = "*"
    if origin and origin in settings.ALLOWED_ORIGINS:
        allow_origin = origin
    elif settings.ENVIRONMENT == "production":
        allow_origin = "https://roomivo.eu"
    else:
        allow_origin = "http://localhost:3000"

    content = {"detail": "Internal server error"}
    if settings.ENVIRONMENT != "production":
        content["detail"] = f"Server error: {type(exc).__name__}"
        content["message"] = str(exc)

    return JSONResponse(
        status_code=500,
        content=content,
        headers={
            "Access-Control-Allow-Origin": allow_origin,
            "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS, PATCH",
            "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Requested-With, Accept, Language",
            "Access-Control-Allow-Credentials": "true",
            "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
            "Cross-Origin-Resource-Policy": "cross-origin",
        }
    )


@fastapi_app.on_event("startup")
async def startup_event():
    """Connect to Redis asynchronously on startup."""
    from app.core.cache import cache
    await cache.connect()


@fastapi_app.get("/diagnostic-check")
async def diagnostic_check():
    return {"status": "ok"}

# ------------------------------------------------------------------
# Include all routers
# ------------------------------------------------------------------
from app.routers import (auth, credentials, location, onboarding, properties, property_photos,
                         property_manager, verification)

api_v1_router = fastapi.routing.APIRouter(prefix="/api/v1")
api_v1_router.include_router(properties.router)
api_v1_router.include_router(property_photos.router)
api_v1_router.include_router(auth.router)
if settings.ENABLE_AGENCY_TOOLING:  # FREEZE 2026-07-04: agency tooling
    api_v1_router.include_router(property_manager.router)
api_v1_router.include_router(onboarding.router)
api_v1_router.include_router(verification.router)
api_v1_router.include_router(location.router)
api_v1_router.include_router(credentials.router)
from app.routers import webhooks
api_v1_router.include_router(webhooks.router)

from app.routers import visits
api_v1_router.include_router(visits.router)

from app.routers import messages
api_v1_router.include_router(messages.router)

from app.routers import stats
api_v1_router.include_router(stats.router)

from app.routers import erp_webhooks

if settings.ENABLE_AGENCY_TOOLING:  # FREEZE 2026-07-04: agency tooling
    api_v1_router.include_router(erp_webhooks.router)

from app.routers import agencies
api_v1_router.include_router(agencies.router)

from app.routers import home_owners
api_v1_router.include_router(home_owners.router)

from app.routers import listing_import
api_v1_router.include_router(listing_import.router)

from app.routers import documents
api_v1_router.include_router(documents.router)

from app.routers import applications
api_v1_router.include_router(applications.router)

from app.routers import notifications
api_v1_router.include_router(notifications.router)

from app.routers import leases
api_v1_router.include_router(leases.router)
from app.routers import lease_files
api_v1_router.include_router(lease_files.router)
from app.routers import official_leases
api_v1_router.include_router(official_leases.router)

from app.routers import esign
api_v1_router.include_router(esign.router)

from app.routers import inventory, inventory_signing
api_v1_router.include_router(inventory.router)
api_v1_router.include_router(inventory_signing.router)

from app.routers import lease_payment
api_v1_router.include_router(lease_payment.router)

from app.routers import dispute
api_v1_router.include_router(dispute.router)

from app.routers import admin
api_v1_router.include_router(admin.router)
from app.routers import admin_panel
api_v1_router.include_router(admin_panel.router)
from app.routers import lease_reviews
api_v1_router.include_router(lease_reviews.router)

from app.routers import media
api_v1_router.include_router(media.router)

from app.routers import feedback
api_v1_router.include_router(feedback.router)

from app.routers import reports
api_v1_router.include_router(reports.router)

from app.routers import listing_questions
api_v1_router.include_router(listing_questions.router)


from app.routers import gdpr
api_v1_router.include_router(gdpr.router)

fastapi_app.include_router(api_v1_router)


# ------------------------------------------------------------------
# Compatibility routes
# ------------------------------------------------------------------
@fastapi_app.api_route("/users/me", methods=["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"])
async def users_me_compatibility(request: Request):
    """Compatibility route for legacy /users/me endpoint"""
    from fastapi.responses import RedirectResponse
    # Redirect to /auth/me with 307 (Temporary Redirect) to preserve method
    return RedirectResponse(url="/auth/me", status_code=307)



# ------------------------------------------------------------------
# Health & root
# ------------------------------------------------------------------
@fastapi_app.get("/health")
async def health_check():
    """Enhanced health check for Render with timing and partial failure detection"""
    import time
    from sqlalchemy import text
    from app.core.cache import cache
    from app.core.circuit_breaker import get_circuit_health
    from app.core.database import AsyncSessionLocal

    status = {"status": "ok", "timestamp": time.time(), "checks": {}}
    start_total = time.time()

    # 1. DB Check
    try:
        t0 = time.time()
        async with AsyncSessionLocal() as session:
            await session.execute(text("SELECT 1"))
        status["checks"]["database"] = {"status": "up", "latency": time.time() - t0}
    except Exception as e:
        status["status"] = "degraded"
        status["checks"]["database"] = {"status": "down", "error": str(e)}

    # 2. Redis Check
    try:
        t0 = time.time()
        redis_ok = False
        if cache.redis_client:
            redis_ok = await cache.redis_client.ping()
        status["checks"]["cache"] = {
            "status": "up" if redis_ok else "down",
            "latency": time.time() - t0,
        }
    except Exception:
        status["checks"]["cache"] = {"status": "error"}

    # 3. Circuits
    status["checks"]["circuits"] = get_circuit_health()

    # 4. Gemini quota
    try:
        from app.core.gemini_quota import get_usage
        status["checks"]["gemini_quota"] = await get_usage()
    except Exception:
        pass

    status["total_latency"] = time.time() - start_total

    return status


@fastapi_app.get("/")
async def root():
    """Root endpoint"""
    return {"message": "Roomivo API", "health": "/health"}


# Static file serving for local development
import os as _os
if _os.path.isdir("uploads"):
    from fastapi.staticfiles import StaticFiles
    fastapi_app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")


# ------------------------------------------------------------------
# CORS safety-net — outermost ASGI wrapper.
# If something crashes so hard that FastAPI's exception handler is
# never reached (DB connection refused, import error, middleware
# crash), this guarantees the browser still gets CORS headers so
# the frontend sees a readable error instead of "Network Error".
# ------------------------------------------------------------------
class CORSSafetyNet:
    """
    Final safety net to catch ANY unhandled exception and return 503
    with correct CORS headers to prevent 'Network Error' in browser.
    """

    def __init__(self, app: ASGIApp):
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        # Track whether the response has already begun. Once http.response.start
        # is on the wire, sending a second one raises inside this handler
        # ("Unexpected ASGI message ... after response already completed"), which
        # replaces the real error with an ASGI crash and drops the very CORS
        # headers this net exists to preserve.
        response_started = False

        async def send_tracked(message) -> None:
            nonlocal response_started
            if message.get("type") == "http.response.start":
                response_started = True
            await send(message)

        try:
            await self.app(scope, receive, send_tracked)
        except Exception as e:
            if response_started:
                logger.error(
                    f"❌ ERROR AFTER RESPONSE STARTED (cannot send 503): {str(e)}",
                    exc_info=True,
                )
                raise
            try:
                import traceback
                logger.error(f"❌ CRITICAL ERROR CAUGHT BY SAFETY NET: {str(e)}", exc_info=True)

                # Use settings directly to avoid circular imports
                try:
                    from app.core.config import settings
                    allowed_origins = settings.ALLOWED_ORIGINS
                except Exception:
                    allowed_origins = ["https://roomivo.eu", "https://www.roomivo.eu", "http://localhost:3000"]
                
                # Default to the first allowed production origin if not found or untrusted
                # fallback index 0 is typically https://roomivo.eu in production
                origin = b"*"
                if allowed_origins:
                    origin = allowed_origins[0].encode()
                
                for header_name, header_value in scope.get("headers", []):
                    if header_name.lower() == b"origin":
                        try:
                            decoded_origin = header_value.decode()
                            if decoded_origin in allowed_origins:
                                origin = header_value
                        except Exception:
                            pass
                        break

                resp_headers = [
                    (b"content-type", b"application/json"),
                    (b"access-control-allow-origin", origin),
                    (b"access-control-allow-methods", b"GET, POST, PUT, DELETE, OPTIONS, PATCH"),
                    (b"access-control-allow-headers", b"Content-Type, Authorization, X-Requested-With, Accept, Language"),
                    (b"access-control-allow-credentials", b"true"),
                    (b"cross-origin-opener-policy", b"unsafe-none"),
                    (b"cross-origin-embedder-policy", b"unsafe-none"),
                    (b"cross-origin-resource-policy", b"cross-origin"),
                ]
                
                # Sanitize error message for JSON
                safe_error = str(e).replace('"', '\\"')
                body = f'{{"detail":"Service temporarily unavailable: {safe_error}"}}'.encode()
                
                await send(
                    {"type": "http.response.start", "status": 503, "headers": resp_headers}
                )
                await send({"type": "http.response.body", "body": body})
            except Exception as nested_e:
                # Absolute last resort if the safety net ITSELF crashes
                logger.error(f"🔥🔥🔥 SAFETY NET CRASHED: {str(nested_e)}")
                # We can't do much here except let it bubble or send a bare-bones response if possible
                raise nested_e


# This is what uvicorn imports: app = CORSSafetyNet(fastapi_app)
# The safety net wraps the entire FastAPI stack.
app = CORSSafetyNet(fastapi_app)
