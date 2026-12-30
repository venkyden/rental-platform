import enum
import uuid
from datetime import datetime
from app.core.timeutils import naive_utcnow

from sqlalchemy import Column, DateTime, Integer
from sqlalchemy import Enum as SQLEnum
from sqlalchemy import ForeignKey, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import relationship

from app.core.database import Base
from app.utils.encryption import EncryptedJSON


class InventoryType(str, enum.Enum):
    MOVE_IN = "move_in"
    MOVE_OUT = "move_out"
    INTERIM = "interim"


class InventoryStatus(str, enum.Enum):
    DRAFT = "draft"
    PENDING_TENANT_SIGNATURE = "pending_tenant_sign"
    PENDING_LANDLORD_SIGNATURE = "pending_landlord_sign"
    COMPLETED = "completed"
    CONTESTED = "contested"


class ItemCondition(str, enum.Enum):
    NEW = "new"
    GOOD = "good"
    FAIR = "fair"
    POOR = "poor"
    DAMAGED = "damaged"
    MISSING = "missing"


class Inventory(Base):
    __tablename__ = "inventories"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    lease_id = Column(
        UUID(as_uuid=True), ForeignKey("leases.id"), nullable=False, index=True
    )

    type = Column(SQLEnum(InventoryType, name="inventory_type_enum"), nullable=False)
    status = Column(
        SQLEnum(InventoryStatus, name="inventory_status_enum"),
        default=InventoryStatus.DRAFT,
        nullable=False,
    )
    date = Column(DateTime, default=naive_utcnow, nullable=False)

    # Counted up by each save, so two people editing at once can't overwrite each other
    version = Column(Integer, nullable=False, default=1, server_default="1")
    details = Column(EncryptedJSON, nullable=True)  # inventory_schemas.Details

    # The file both read and sign. None while the report can still be changed.
    document_key = Column(String, nullable=True)
    document_hash = Column(String, nullable=True)  # SHA-256 of that file
    step_up = Column(JSONB, nullable=True)  # emailed signing codes, hashed, by party
    manifest = Column(JSONB, nullable=True)  # sealed once both have signed
    completed_at = Column(DateTime, nullable=True)
    # What the tenant asked to add after signing, with the landlord's answers
    additions = Column(EncryptedJSON, nullable=True)

    # One audit entry each (services.esign.build_audit_entry)
    signature_tenant = Column(JSONB, nullable=True)
    signature_landlord = Column(JSONB, nullable=True)

    general_notes = Column(Text, nullable=True)

    # Relationships
    lease = relationship("Lease", back_populates="inventories")
    items = relationship(
        "InventoryItem", back_populates="inventory", cascade="all, delete-orphan",
        order_by="InventoryItem.position"
    )


class InventoryItem(Base):
    __tablename__ = "inventory_items"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    inventory_id = Column(
        UUID(as_uuid=True), ForeignKey("inventories.id", ondelete="CASCADE"), nullable=False, index=True
    )

    # Keys of services.inventory_catalogue, or the parties' own words
    name = Column(String, nullable=False)
    category = Column(String, nullable=True)  # the room
    position = Column(Integer, nullable=False, default=0, server_default="0")
    quantity = Column(Integer, nullable=True)

    condition = Column(
        SQLEnum(ItemCondition, name="item_condition_enum"), nullable=True  # None: not looked at yet
    )
    photos = Column(JSONB, default=list)  # [{"id", "storage_key"}], read through the API only
    # On the way out: the same thing in the move-in report
    entry_item_id = Column(
        UUID(as_uuid=True), ForeignKey("inventory_items.id", ondelete="SET NULL"), nullable=True)
    notes = Column(Text, nullable=True)

    # Relationships
    inventory = relationship("Inventory", back_populates="items")
