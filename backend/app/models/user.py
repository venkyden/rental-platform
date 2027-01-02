import enum
import uuid
from datetime import date, datetime
from typing import Optional
from app.core.timeutils import naive_utcnow

from sqlalchemy import JSON, TIMESTAMP, Boolean, Column, DateTime
from sqlalchemy import Enum as SQLEnum
from sqlalchemy import ForeignKey, Integer, String
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.core.database import Base
from app.core.terms import TERMS_VERSION


class UserRole(str, enum.Enum):
    TENANT = "tenant"
    LANDLORD = "landlord"
    PROPERTY_MANAGER = "property_manager"
    ADMIN = "admin"


# The banded strings the solvency rails write (fr_2ddoc / fx_normalise).
_INCOME_BANDS = (">=3.0", ">=2.5", ">=2.0", "<2.0")
LOAN_BAND = "loan_approved"
_FUNDS_BANDS = ("covers_12m_plus", "covers_6m", "covers_3m", "covers_under_3m")


class VerificationStatus(str, enum.Enum):
    PENDING = "pending"
    VERIFIED = "verified"
    FAILED = "failed"
    EXPIRED = "expired"


class User(Base):
    __tablename__ = "users"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email = Column(String, unique=True, nullable=False, index=True)
    hashed_password = Column(String, nullable=True)  # Nullable for Google-only accounts
    google_id = Column(String, unique=True, nullable=True, index=True)
    role = Column(
        SQLEnum(
            UserRole,
            name="userrole",
            native_enum=True,
            values_callable=lambda x: [e.value for e in x],
        ),
        nullable=False,
    )

    # Profile fields
    full_name = Column(String, nullable=True)
    # Dedicated given name — trust lines must never parse full_name (surname leak,
    # see 830556e). Nullable: captured at profile/onboarding, never backfilled by guess.
    first_name = Column(String, nullable=True)
    phone = Column(String, nullable=True)
    bio = Column(String, nullable=True)
    profile_picture_url = Column(String, nullable=True)
    # storage key of current avatar — avatars/ keys are randomized, not per-user
    # prefixable, so replace/erasure purge needs this (GDPR purge parity)
    avatar_storage_key = Column(String, nullable=True)

    # Verification status
    email_verified = Column(Boolean, default=False)
    identity_verified = Column(Boolean, default=False)
    identity_status = Column(String, default="unverified") # unverified, pending, verified, rejected
    employment_verified = Column(Boolean, default=False)
    employment_status = Column(String, default="unverified")
    income_verified = Column(Boolean, default=False)
    income_status = Column(String, default="unverified")
    ownership_verified = Column(Boolean, default=False)
    ownership_status = Column(String, default="unverified")
    kbis_verified = Column(Boolean, default=False)
    carte_g_verified = Column(Boolean, default=False)
    
    guarantor_type = Column(String, nullable=True) # 'visale' | 'garantme' | 'physical' | 'none'
    guarantor_status = Column(String, default="unverified")
    visale_id = Column(String, nullable=True)
    garantme_ref = Column(String, nullable=True)

    # Identity verification data (Encrypted for GDPR Compliance)
    from app.utils.encryption import EncryptedJSON
    identity_data = Column(EncryptedJSON, nullable=True)
    employment_data = Column(EncryptedJSON, nullable=True)
    ownership_data = Column(EncryptedJSON, nullable=True)
    income_data = Column(EncryptedJSON, nullable=True)
    guarantor_data = Column(EncryptedJSON, nullable=True)
    # Deposit-binding (item 15) + entity/SCI landlord verification (item 16).
    # Own column, NOT ownership_data: the property/control endpoint reassigns
    # ownership_data wholesale, which would clobber a nested binding.
    deposit_binding_data = Column(EncryptedJSON, nullable=True)

    @property
    def solvency_verified(self) -> bool:
        """Single source of truth for "is this user solvency-verified?": the income
        rail OR a MEDIUM funds_coverage (INTL funds rail). Consumed by the status
        endpoint, the auth/me UserResponse, and the landlord-facing applicant schema,
        so funds-only applicants read as verified everywhere — not just their own
        dashboard. Does NOT mutate income_verified (the rails stay distinct axes).
        A loan approval alone doesn't count: the money isn't paid out yet."""
        funds = (self.income_data or {}).get("funds_coverage") or {}
        has_funds = funds.get("assurance") == "MEDIUM" and funds.get("document_type") != "loan_approval"
        return bool(self.income_verified) or has_funds

    @property
    def guarantee_sign_by(self) -> Optional[str]:
        """Last day to sign a lease with the checked certificate (ISO date)."""
        return (self.guarantor_data or {}).get("validity_date") if self.guarantor_status == "verified" else None

    @property
    def guarantor_status_now(self) -> Optional[str]:
        """guarantor_status, except that a certificate past its deadline reads "expired"."""
        sign_by = self.guarantee_sign_by
        return "expired" if sign_by and sign_by < date.today().isoformat() else self.guarantor_status

    @property
    def guarantor_checked_on(self) -> Optional[str]:
        """Day a person's guarantor papers were read (ISO date). Certificates carry a deadline instead."""
        if self.guarantor_type != "physical" or self.guarantor_status != "verified":
            return None
        return ((self.guarantor_data or {}).get("verified_at") or "")[:10] or None

    @property
    def situation_checked(self) -> Optional[str]:
        """What a school letter or company registration showed. Never counts as income."""
        return ((self.income_data or {}).get("situation") or {}).get("kind")

    def _income_band_source(self) -> Optional[dict]:
        for source in (self.income_data or {}, self.identity_data or {}):
            band = source.get("solvency_ratio")
            if band in _INCOME_BANDS and source.get("solvency_assurance") not in (None, "UNVERIFIED"):
                return source
        return None

    @property
    def income_band(self) -> Optional[str]:
        """Checked income-to-rent band for the applicant card. Read from the INTL
        income rail (income_data) or the FR 2D-Doc avis rail (identity_data).
        Only a known band string ever leaves: never an amount or a currency."""
        source = self._income_band_source()
        return source.get("solvency_ratio") if source else None

    @property
    def income_band_rent(self) -> Optional[int]:
        """The monthly rent the income band was measured against (None for bands
        recorded before it was kept). Never sent as such: it decides whether a
        landlord may see the band for a given listing."""
        source = self._income_band_source()
        rent = source.get("solvency_reference_rent") if source else None
        return rent if isinstance(rent, int) and rent > 0 else None

    @property
    def funds_band_rent(self) -> Optional[int]:
        funds = (self.income_data or {}).get("funds_coverage") or {}
        rent = funds.get("reference_rent") if self.funds_band in _FUNDS_BANDS else None
        return rent if isinstance(rent, int) and rent > 0 else None

    @property
    def funds_band(self) -> Optional[str]:
        """Months of rent the checked funds cover (INTL funds rail), as a band.
        A loan approval is only a promise, so it never reads as months of rent."""
        funds = (self.income_data or {}).get("funds_coverage") or {}
        if funds.get("document_type") == "loan_approval":
            # ISO dates compare as text. No date: checked before letters had to be current.
            return LOAN_BAND if (funds.get("valid_until") or "") >= date.today().isoformat() else None
        band = funds.get("funds_band")
        return band if funds.get("assurance") == "MEDIUM" and band in _FUNDS_BANDS else None

    @property
    def funds_from_sponsor(self) -> bool:
        funds = (self.income_data or {}).get("funds_coverage") or {}
        return self.funds_band in _FUNDS_BANDS and funds.get("funds_source") == "sponsor"

    # Trust scoring
    trust_score = Column(Integer, default=0)  # 0-100
    risk_tier = Column(String, nullable=True)  # LOW_RISK, MEDIUM_RISK, etc.

    # Onboarding & Segmentation
    segment = Column(String, nullable=True)  # D1/D2/D3/S1/S2/S3
    preferences = Column(JSON, nullable=True)  # User preferences from questionnaire
    
    # Track which roles the user has unlocked
    available_roles = Column(JSON, default=lambda: ["tenant"])
    # Track onboarding completion per role (e.g. {"tenant": True, "property_manager": False})
    onboarding_status = Column(JSON, default=dict)
    
    # Deprecated: use onboarding_status instead. Kept for backward compatibility
    onboarding_completed = Column(Boolean, default=False)

    # GDPR consent tracking
    marketing_consent = Column(Boolean, default=False)
    marketing_consent_at = Column(DateTime, nullable=True)
    contact_preferences = Column(JSON, nullable=True)  # Notification/contact prefs
    terms_acceptances = Column(JSON, nullable=True)  # one entry per version accepted, see core/terms.py

    @property
    def terms_accepted(self) -> bool:
        """The person accepted the terms in force now."""
        return any(a.get("version") == TERMS_VERSION for a in self.terms_acceptances or [])

    # Timestamps
    created_at = Column(DateTime, default=naive_utcnow)
    updated_at = Column(DateTime, default=naive_utcnow, onupdate=naive_utcnow)
    last_login = Column(DateTime, nullable=True)
    refresh_token_version = Column(Integer, default=1)

    # Soft delete
    is_active = Column(Boolean, default=True)

    # Relationships
    applications = relationship("Application", back_populates="tenant")
    dossiers = relationship("TrustDossier", back_populates="user", cascade="all, delete-orphan")


class VerificationRecord(Base):
    __tablename__ = "verification_records"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), nullable=False, index=True)

    # Verification type
    verification_type = Column(
        String, nullable=False
    )  # passive_eidv, document, liveness, employment

    # Status and results
    status = Column(SQLEnum(VerificationStatus), nullable=False)
    confidence_score = Column(Integer, nullable=True)  # 0-100

    # Data collected during verification
    verification_data = Column(JSON, nullable=True)

    # Timestamps
    created_at = Column(DateTime, default=naive_utcnow)
    completed_at = Column(DateTime, nullable=True)


class OnboardingResponse(Base):
    """Store onboarding questionnaire responses"""

    __tablename__ = "onboarding_responses"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), unique=True)

    responses = Column(JSONB)  # Store all questionnaire answers

    # Detected segment
    detected_segment = Column(String, nullable=True)  # D1, D2, D3, S1, S2, S3

    # Metadata
    completed_at = Column(DateTime, default=naive_utcnow)
