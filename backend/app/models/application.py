"""
Application model for rental candidatures.
"""

import enum
import uuid

from sqlalchemy import TIMESTAMP, Column, ForeignKey, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.core.database import Base


class ApplicationStatus(str, enum.Enum):
    PENDING = "pending"
    REVIEWING = "reviewing"
    APPROVED = "approved"
    REJECTED = "rejected"
    WITHDRAWN = "withdrawn"
    CLOSED = "closed"  # the home was let to someone else, or its listing deleted


class Application(Base):
    __tablename__ = "applications"
    __table_args__ = (
        # A tenant may apply to a given property only once. DB-enforced so the
        # app-level pre-check can't be defeated by a concurrent double-submit.
        UniqueConstraint("tenant_id", "property_id", name="uq_application_tenant_property"),
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)

    # Links
    tenant_id = Column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=False, index=True
    )
    property_id = Column(
        UUID(as_uuid=True), ForeignKey("properties.id"), nullable=False, index=True
    )

    # Data
    status = Column(String, default="pending", nullable=False, index=True)
    cover_letter = Column(Text, nullable=True)

    # Snapshot of profile/docs at time of application (optional, for immutability)
    snapshot_data = Column(JSONB, nullable=True)

    # Timestamps
    created_at = Column(TIMESTAMP, server_default=func.now())
    updated_at = Column(TIMESTAMP, server_default=func.now(), onupdate=func.now())

    # Relationships
    tenant = relationship("User", back_populates="applications")
    property = relationship("Property", back_populates="applications")
