"""
Signing-key endpoints — the published Ed25519 public key(s).

The credential layer (issue, public verify, evidence PDF, revoke) was taken out
of the live app on 2026-12-23 and parked on the `archive/credential-layer`
branch. These two endpoints stay because e-sign signs leases with the same key
(services/esign.py), so the key must remain published.

- GET /credentials/public-key  — PUBLIC
- GET /credentials/public-keys — PUBLIC
"""

from fastapi import APIRouter
from fastapi.responses import Response
from pydantic import BaseModel

from app.services.credential import credential_service

router = APIRouter(prefix="/credentials", tags=["Credentials"])


# ── endpoints ────────────────────────────────────────────────────────────────

@router.get("/public-key", summary="Ed25519 public key (PEM)")
async def get_public_key():
    """
    Returns the PEM-encoded Ed25519 public key used to verify credential signatures.
    Technical / B2B verifiers can check signatures independently without calling this API.
    """
    return Response(
        content=credential_service.public_key_pem(),
        media_type="application/x-pem-file",
    )


class KeyHistoryEntry(BaseModel):
    kid: str
    public_key_pem: str
    status: str  # active | retired


class PublicKeysResponse(BaseModel):
    keys: list[KeyHistoryEntry]


@router.get("/public-keys", summary="Verification key history (JSON)", response_model=PublicKeysResponse)
async def get_public_keys():
    """
    All verification keys: active signing key first, then retired keys kept
    verify-only until credentials they signed expire.

    Each entry: {kid, public_key_pem, status: active|retired}. Credential
    `kid` names its signing key; verifiers should reject unknown kids.
    Rotation runbook: docs/features/trust-layer/KEY-LIFECYCLE.md
    """
    return PublicKeysResponse(keys=credential_service.key_history())
