import enum
import uuid

from sqlalchemy import JSON, Boolean, Column, Date, DateTime
from sqlalchemy import Enum as SQLEnum
from sqlalchemy import ForeignKey, Integer, Numeric, String
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import relationship

from sqlalchemy.sql import false, func
from app.core.database import Base


class LeaseType(str, enum.Enum):
    MEUBLE = "meuble"
    VIDE = "vide"
    MOBILITE = "mobilite"
    ETUDIANT = "etudiant"


class LeaseStatus(str, enum.Enum):
    DRAFT = "draft"
    SIGNED = "signed"
    ACTIVE = "active"
    TERMINATED = "terminated"


class VisitSlot(Base):
    __tablename__ = "visit_slots"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    property_id = Column(
        UUID(as_uuid=True), ForeignKey("properties.id"), nullable=False, index=True
    )
    landlord_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    tenant_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)

    start_time = Column(DateTime(timezone=True), nullable=False, index=True)
    end_time = Column(DateTime(timezone=True), nullable=False)
    is_booked = Column(Boolean, default=False)
    is_video = Column(Boolean, nullable=False, default=False, server_default=false())
    confirmed_at = Column(DateTime(timezone=True), nullable=True)  # null = the landlord hasn't answered
    meeting_link = Column(String, nullable=True)  # by video, once confirmed

    # Room targeting
    room_index = Column(Integer, nullable=True)  # null = property-level visit
    room_label = Column(String(100), nullable=True)  # e.g. 'Bedroom 1'

    # Relationships
    property = relationship("Property", back_populates="visit_slots")
    landlord = relationship("User", foreign_keys=[landlord_id])
    tenant = relationship("User", foreign_keys=[tenant_id])


class Lease(Base):
    __tablename__ = "leases"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    property_id = Column(
        UUID(as_uuid=True), ForeignKey("properties.id"), nullable=False, index=True
    )
    landlord_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    tenant_id = Column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=True, index=True
    )

    # Contract details
    start_date = Column(Date, nullable=False)
    end_date = Column(Date, nullable=True)  # Null for CDI 3-year renewable
    rent_amount = Column(Numeric(10, 2), nullable=False)
    deposit_amount = Column(Numeric(10, 2), nullable=False)
    # Copied from the listing when the lease is created: "signing" or "keys".
    deposit_due = Column(String(10), default="signing", nullable=False, server_default="signing")
    charges_amount = Column(Numeric(10, 2), nullable=False)
    lease_type = Column(
        SQLEnum(
            LeaseType,
            name="lease_type_enum",
            native_enum=True,
            values_callable=lambda x: [e.value for e in x],
        ),
        nullable=False,
    )
    status = Column(String, default="draft")

    # Document management
    pdf_path = Column(String, nullable=True)
    signature_data = Column(JSONB, nullable=True)
    landlord_signature = Column(String, nullable=True)  # Base64 PNG
    tenant_signature = Column(String, nullable=True)  # Base64 PNG

    # E-sign Path B (in-house Ed25519 — DOSSIER §5.7)
    document_hash = Column(String, nullable=True)  # SHA-256 hex of signed PDF (SG-3 anchor)
    document_source = Column(String, nullable=True)  # 'uploaded' (Path B) | 'generated'
    esign_manifest = Column(JSONB, nullable=True)  # Ed25519-signed manifest, set when both sign

    # Official lease: the landlord's answers and the stored diagnostics, to correct it later
    from app.utils.encryption import EncryptedJSON
    terms = Column(EncryptedJSON, nullable=True)  # {"answers": LeaseTerms, "annexes": {name: storage key}}
    template_version = Column(String(20), nullable=True)
    first_payment = Column(EncryptedJSON, nullable=True)  # bank details and marks (routers/lease_payment.py)

    # Metadata
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    @property  # keep above the `property` relationship, which shadows the builtin
    def document_present(self) -> bool:
        """Whether there is a document to sign (same test as the e-sign status)."""
        return bool(self.document_hash)

    # Relationships
    property = relationship("Property", back_populates="leases")
    landlord = relationship("User", foreign_keys=[landlord_id])
    tenant = relationship("User", foreign_keys=[tenant_id])

    inventories = relationship(
        "Inventory", back_populates="lease", cascade="all, delete-orphan"
    )
    disputes = relationship(
        "Dispute", back_populates="lease", cascade="save-update, merge",
        passive_deletes=True
    )  # Disputes must survive lease deletion — they contain legal evidence
