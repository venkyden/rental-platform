"""
Notification models for the platform notification system.
"""

import enum
import uuid
from datetime import datetime
from app.core.timeutils import naive_utcnow

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, String, Text, false
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.core.database import Base


class NotificationType(str, enum.Enum):
    APPLICATION = "application"
    MESSAGE = "message"
    VISIT = "visit"
    MATCH = "match"
    VERIFICATION = "verification"
    SYSTEM = "system"
    DISPUTE = "dispute"
    LEASE = "lease"


class Notification(Base):
    """User notifications"""

    __tablename__ = "notifications"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )

    # Notification content
    type = Column(
        String, nullable=False
    )  # application, message, visit, match, verification, system
    title = Column(String, nullable=False)
    message = Column(Text, nullable=False)
    action_url = Column(
        String, nullable=True
    )  # Link to relevant page (e.g., /applications/123)

    # Metadata
    extra_data = Column(String, nullable=True)  # JSON string for additional data

    # Status
    read = Column(Boolean, default=False, index=True)
    read_at = Column(DateTime, nullable=True)

    # Not emailed yet: its reader gets a daily or weekly summary.
    waits_for_summary = Column(Boolean, nullable=False, default=False, server_default=false())

    # Timestamps
    created_at = Column(DateTime, default=naive_utcnow)

    # Relationships
    user = relationship("User", backref="notifications")
