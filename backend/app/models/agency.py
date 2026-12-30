"""
The estate agency behind a `property_manager` account.

Anyone can type a real agency's company number, so an admin compares the professional
card with the public register before the agency's listings can go online. Only the
details needed for that comparison are kept, never a copy of the card.
"""

import uuid

from sqlalchemy import Boolean, Column, Date, DateTime, ForeignKey, String, Text
from sqlalchemy.dialects.postgresql import UUID

from app.core.database import Base
from app.core.timeutils import naive_utcnow


class Agency(Base):
    __tablename__ = "agencies"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True)
    siren = Column(String(9), nullable=False)
    name = Column(String(255), nullable=False)  # as the national company register has it
    run_by_user = Column(Boolean, nullable=False)  # the register names this person as a director
    card_number = Column(String(40), nullable=False)
    card_issuer = Column(String(120), nullable=False)  # the chamber of commerce that issued it
    card_expires_on = Column(Date, nullable=False)
    # The card's expiry when an admin last approved it: a date sent since doesn't count yet.
    approved_until = Column(Date)
    guarantor = Column(String(300), nullable=False)  # name and address of the financial guarantor, or "none"
    status = Column(String(20), nullable=False, default="pending", index=True)  # 'pending' | 'approved' | 'refused'
    decision_reason = Column(Text, nullable=True)
    decided_at = Column(DateTime, nullable=True)
    decided_by = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    submitted_at = Column(DateTime, nullable=False, default=naive_utcnow)
