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
from app.services.guarantor_papers import income_covers


class ApplicationStatus(str, enum.Enum):
    PENDING = "pending"
    REVIEWING = "reviewing"
    APPROVED = "approved"
    REJECTED = "rejected"
    WITHDRAWN = "withdrawn"
    CLOSED = "closed"  # the home was let to someone else, or its listing deleted


_OPEN = (ApplicationStatus.PENDING, ApplicationStatus.REVIEWING, ApplicationStatus.APPROVED)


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

    def keep_guarantor_income(self, tenant, listing) -> None:
        """Keep whether the guarantor's income reaches three times this listing's rent.

        Worked out once: if it followed the listing's rent, a landlord could find the
        income by editing the rent and watching the answer change. Dropped when the
        guarantor goes, and on applications that are closed.
        """
        kept = {k: v for k, v in (self.snapshot_data or {}).items() if k != "guarantor_income"}
        if tenant.guarantor_checked_on and listing and self.status in _OPEN:
            rent = listing.rent_with_charges
            kept["guarantor_income"] = {"answer": income_covers(tenant.guarantor_data, rent), "rent": rent}
        self.snapshot_data = kept or None

    def guarantor_income_covers(self, listing) -> str:
        """The answer kept, as far as it still holds for the listing's rent today."""
        kept = (self.snapshot_data or {}).get("guarantor_income") or {}
        rent = listing.rent_with_charges
        if kept.get("answer") == "yes" and rent <= kept["rent"]:
            return "yes"
        return "no" if kept.get("answer") == "no" and rent >= kept["rent"] else "unknown"

    # Timestamps
    created_at = Column(TIMESTAMP, server_default=func.now())
    updated_at = Column(TIMESTAMP, server_default=func.now(), onupdate=func.now())

    # Relationships
    tenant = relationship("User", back_populates="applications")
    property = relationship("Property", back_populates="applications")
