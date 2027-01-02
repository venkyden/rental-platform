"""
Property models for Roomivo.
"""

import uuid

from sqlalchemy import (DECIMAL, JSON, TIMESTAMP, Boolean, Column, Date, ForeignKey,
                        Integer, String, Text)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.core.database import Base


class Property(Base):
    """Property listing model"""

    __tablename__ = "properties"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    landlord_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)

    # Basic Info
    title = Column(String(200), nullable=False)
    description = Column(Text)
    property_type = Column(String(50))  # 'apartment', 'house', 'studio', 'room'

    # Location
    address_line1 = Column(String(200), nullable=False)
    address_line2 = Column(String(200))
    city = Column(String(100), nullable=False, index=True)
    postal_code = Column(String(20), nullable=False, index=True)
    country = Column(String(100), default="France")
    latitude = Column(DECIMAL(10, 8), index=True)
    longitude = Column(DECIMAL(11, 8), index=True)

    bedrooms = Column(Integer, nullable=False)
    bathrooms = Column(DECIMAL(3, 1))
    size_sqm = Column(DECIMAL(8, 2))
    floor_number = Column(Integer)
    furnished = Column(Boolean, default=False)
    # Authoritative colocation signal — decoupled from property_type='room',
    # which is ambiguous (single room in someone's home vs. a flat rented
    # room-by-room). Legacy data without this flag still matches via the
    # property_type/amenities OR-fallback in _apply_property_filters.
    is_colocation = Column(Boolean, default=False, nullable=False, server_default="false")

    # Detailed Rooms Configuration
    accommodation_capacity = Column(Integer)
    rooms_count = Column(Integer)  # matches "number of pieces"
    living_room_type = Column(String(50))  # 'Private', 'Common', 'None'
    kitchen_type = Column(String(50))  # 'Private', 'Municipality', 'None'
    # Detailed configurations for each bedroom — element shape (heterogeneous
    # across record eras, see PropertyDetailClient.tsx RoomDetail): surface,
    # surface_sqm, size_sqm, capacity, description, bedding, custom_amenities,
    # status ('available'|'occupied'), available_from, monthly_rent (colocation
    # per-room pricing, WP2).
    room_details = Column(JSONB)

    # Pricing
    monthly_rent = Column(DECIMAL(10, 2), nullable=False)
    deposit = Column(DECIMAL(10, 2))
    deposit_due = Column(String(10), default="signing", nullable=False, server_default="signing")  # or "keys"
    charges = Column(DECIMAL(10, 2))
    charges_included = Column(
        Boolean, default=False
    )  # True=CC (charges comprises), False=HC
    charges_description = Column(
        Text
    )  # "Water, maintenance, garbage, building insurance"

    # Guarantor Preferences
    guarantor_required = Column(Boolean, default=False)
    accepted_guarantor_types = Column(
        JSONB
    )  # ['physical', 'visale', 'garantme', 'organisation']
    accepted_tenant_types = Column(
        JSONB
    )  # occupations only: student, employee, freelancer (see property_schemas.TenantType)
    guarantor_income_multiple = Column(DECIMAL(3, 1))  # e.g. 3.0 = 3x rent required

    # Availability
    available_from = Column(Date)
    lease_duration_months = Column(Integer)  # NULL = flexible

    # French Compliance (Loi ALUR)
    dpe_rating = Column(String(1))  # A-G energy performance rating (required in France)
    ges_rating = Column(String(1))  # A-G greenhouse gas emissions rating
    dpe_value = Column(Integer)  # kWh/m²/year
    ges_value = Column(Integer)  # kg CO2/m²/year
    surface_type = Column(
        String(20), default="standard"
    )  # 'loi_carrez' for apartments (required)
    construction_year = Column(Integer)  # For DPE context

    # Rent Control (Encadrement des Loyers) — Loi ELAN Art. 140
    loyer_reference = Column(DECIMAL(10, 2))  # Reference rent €/m²
    loyer_reference_majore = Column(DECIMAL(10, 2))  # Max reference rent €/m²
    complement_de_loyer = Column(DECIMAL(10, 2))  # Justified supplement
    complement_de_loyer_justification = Column(Text)

    # DPE F/G rent freeze (loi Climat / décret 2021-19)
    # Rent paid by the departing tenant (HC) used to cap the next lease rent for F/G DPE.
    previous_tenant_rent = Column(DECIMAL(10, 2))  # €/month HC, NULL = first tenant or unknown
    # True if the property is in an overseas DOM (Guadeloupe, Martinique, Guyane,
    # La Réunion, Mayotte) where the F/G freeze took effect from 1 July 2024 (not 24/08/2022).
    is_overseas_dom = Column(Boolean, default=False)

    # Natural Risks (ERP/ERNMT)
    natural_risks_compliant = Column(Boolean, default=False)

    # Features & Amenities
    amenities = Column(JSONB)  # ['parking', 'elevator', 'balcony', etc.]
    custom_amenities = Column(JSONB)  # User-defined amenities
    # The landlord's own answers from the walk-through tap list, and the household
    # card for a shared home. Shapes: app/services/walkthrough_catalogue.py.
    walkthrough_answers = Column(JSONB)
    flatmates = Column(JSONB)
    # True while the owner has marked an item the furnished-housing decree requires as
    # absent or not working: the listing is then not shown as furnished. Kept in step with
    # the answers on every write (routers/properties.py, _refresh_furnished).
    furnished_incomplete = Column(Boolean, default=False, nullable=False, server_default="false")
    public_transport = Column(JSONB)  # ['Metro Line 1', 'Bus 42']
    nearby_landmarks = Column(JSONB)  # ['School - 200m', 'Supermarket - 500m']

    # Utilities
    utilities_included = Column(JSONB)  # ['electricity', 'gas', 'water', 'internet']
    caf_eligible = Column(Boolean, default=False)

    # Photos (will be managed by PropertyMedia table, but keep this for quick access)
    photos = Column(JSONB)  # [{'url': '...', 'order': 1}, ...]

    # Status
    status = Column(
        String(20), default="draft", index=True
    )  # 'draft', 'active', 'rented', 'inactive'

    # Listed by an estate agency for its owner. Set when the listing is created and kept,
    # so that changing role doesn't lift the agency rules (services/agency_rules.py).
    by_agency = Column(Boolean, default=False, nullable=False, server_default="false")
    agency_reference = Column(String(50))  # the agency's own, by which its file finds the home again
    # "provisions", "forfait" or "reel" (services/lease_terms.py): an agency's advert must say it.
    charges_mode = Column(String(20))
    agency_fee_zone = Column(String(20))  # a key of agency_rules.FEE_CAPS
    agency_fee = Column(DECIMAL(8, 2))  # € the tenant pays: visits, file and lease
    agency_inventory_fee = Column(DECIMAL(8, 2))  # € the tenant pays: move-in inventory

    # Verification
    ownership_verified = Column(Boolean, default=False)
    from app.utils.encryption import EncryptedJSON
    ownership_data = Column(EncryptedJSON)
    # {kind, company_name, siren}: who the lease names as the landlord (models/home_owner.py).
    # Never in a listing's public answer.
    owner = Column(JSON(none_as_null=True))

    # Accepted Tenant Types (for matching service)
    # Note: Also stored in accepted_tenant_types JSONB above — this relationship
    # is purely for backward compatibility

    # Metadata
    created_at = Column(TIMESTAMP, server_default=func.now())
    updated_at = Column(TIMESTAMP, server_default=func.now(), onupdate=func.now())
    published_at = Column(TIMESTAMP)
    views_count = Column(Integer, default=0)

    @property
    def rent_with_charges(self) -> float:
        charges = 0 if self.charges_included else self.charges or 0
        return float(self.monthly_rent or 0) + float(charges)

    # Relationships
    landlord = relationship("User", backref="properties", foreign_keys=[landlord_id])
    media_sessions = relationship(
        "PropertyMediaSession", back_populates="property", cascade="all, delete-orphan"
    )
    media = relationship(
        "PropertyMedia", back_populates="property", cascade="all, delete-orphan"
    )
    visit_slots = relationship(
        "VisitSlot", back_populates="property", cascade="all, delete-orphan"
    )
    leases = relationship(
        "Lease", back_populates="property", cascade="all, delete-orphan"
    )
    conversations = relationship(
        "Conversation", back_populates="property", cascade="all, delete-orphan"
    )
    applications = relationship(
        "Application", back_populates="property", cascade="all, delete-orphan"
    )


class PropertyMediaSession(Base):
    """Media capture session for location-verified uploads"""

    __tablename__ = "property_media_sessions"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    property_id = Column(
        UUID(as_uuid=True), ForeignKey("properties.id", ondelete="CASCADE"), nullable=False
    )

    # Shareable link details
    verification_code = Column(String(50), unique=True, nullable=False)
    generated_by = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    expires_at = Column(TIMESTAMP, nullable=False)
    is_active = Column(Boolean, default=True)

    # Location verification
    target_address = Column(Text)
    target_latitude = Column(DECIMAL(10, 8))
    target_longitude = Column(DECIMAL(11, 8))
    gps_radius_meters = Column(Integer, default=500)

    # Room targeting
    room_index = Column(Integer, nullable=True)  # null = property-level / common area
    room_label = Column(String(100), nullable=True)  # e.g. 'Bedroom 1'

    # GPS verification state (verify-once: set True on first upload within radius)
    location_verified = Column(Boolean, default=False)
    location_verified_at = Column(TIMESTAMP, nullable=True)

    # Audit trail
    created_at = Column(TIMESTAMP, server_default=func.now())

    # Relationships
    property = relationship("Property", back_populates="media_sessions")
    media = relationship("PropertyMedia", back_populates="session")


class PropertyMedia(Base):
    """Property photos and videos"""

    __tablename__ = "property_media"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    property_id = Column(
        UUID(as_uuid=True), ForeignKey("properties.id", ondelete="CASCADE"), nullable=False
    )
    session_id = Column(UUID(as_uuid=True), ForeignKey("property_media_sessions.id"))

    # Media details
    media_type = Column(String(20))  # 'photo' or 'video'
    file_url = Column(Text, nullable=False)
    file_size = Column(Integer)  # bytes
    order_index = Column(Integer, default=0)
    is_cover = Column(Boolean, default=False)

    # Room targeting
    room_index = Column(Integer, nullable=True)  # null = property-level / common area
    room_label = Column(String(100), nullable=True)  # e.g. 'Bedroom 1'

    # Verification metadata
    captured_latitude = Column(DECIMAL(10, 8))
    captured_longitude = Column(DECIMAL(11, 8))
    gps_accuracy = Column(DECIMAL(8, 2), nullable=True)  # meters
    distance_from_target = Column(DECIMAL(8, 2))  # meters
    captured_at = Column(TIMESTAMP)
    device_id = Column(String(512))

    # Watermark data
    watermark_address = Column(Text)

    # Review status
    verification_status = Column(
        String(20), default="verified"
    )  # 'verified', 'pending_review', 'rejected'
    verified_at = Column(TIMESTAMP)

    created_at = Column(TIMESTAMP, server_default=func.now())

    # Relationships
    property = relationship("Property", back_populates="media")
    session = relationship("PropertyMediaSession", back_populates="media")


class SavedProperty(Base):
    """User's wishlist / saved listings"""

    __tablename__ = "saved_properties"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    property_id = Column(
        UUID(as_uuid=True), ForeignKey("properties.id", ondelete="CASCADE"), nullable=False
    )
    created_at = Column(TIMESTAMP, server_default=func.now())

    # Relationships
    user = relationship("User", backref="saved_properties")
    property = relationship("Property", backref="saved_by_users")
