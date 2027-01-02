"""
Pydantic schemas for property endpoints.
"""

from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, List, Literal, Optional
from uuid import UUID

from pydantic import BaseModel, Field, field_validator, model_validator, computed_field

from app.models.home_owner import HomeOwner


# Occupations only. Family situation and nationality are protected grounds
# (Code pénal 225-1, loi 89-462 art. 1) and may not be listed as criteria.
TenantType = Literal["student", "employee", "freelancer"]

class PropertyCreate(BaseModel):
    """Schema for creating a new property"""

    title: str = Field(..., min_length=10, max_length=200)
    description: Optional[str] = None
    property_type: str  # 'apartment', 'house', 'studio', 'room'

    address_line1: str
    address_line2: Optional[str] = None
    city: str
    postal_code: str
    country: str = "France"

    bedrooms: int = Field(..., ge=0)
    bathrooms: Optional[Decimal] = Field(None, ge=Decimal("0"))
    size_sqm: Optional[Decimal] = Field(None, gt=Decimal("0"), le=Decimal("1000"))
    floor_number: Optional[int] = None
    furnished: bool = False
    is_colocation: bool = False

    accommodation_capacity: Optional[int] = Field(None, gt=0)
    rooms_count: Optional[int] = Field(None, gt=0)
    living_room_type: Optional[str] = None
    kitchen_type: Optional[str] = None
    room_details: Optional[List[dict]] = []

    monthly_rent: Decimal = Field(..., gt=Decimal("0"))
    deposit: Optional[Decimal] = Field(None, ge=Decimal("0"))
    deposit_due: Literal["signing", "keys"] = "signing"
    charges: Optional[Decimal] = Field(None, ge=Decimal("0"))
    charges_included: bool = False
    charges_description: Optional[str] = None

    available_from: Optional[date] = None
    lease_duration_months: Optional[int] = Field(None, gt=0)

    amenities: Optional[List[str]] = []
    custom_amenities: Optional[List[str]] = []  # User-defined amenities
    public_transport: Optional[List[str]] = []  # e.g., ["Metro Line 1", "Bus 42"]
    nearby_landmarks: Optional[List[str]] = (
        []
    )  # e.g., ["School - 200m", "Supermarket Carrefour - 500m"]

    # Utilities & Eligibility
    utilities_included: Optional[List[str]] = (
        []
    )  # ['electricity', 'gas', 'water', 'internet']
    caf_eligible: bool = False
    # Guarantor Preferences
    guarantor_required: bool = False
    accepted_guarantor_types: Optional[List[str]] = (
        []
    )  # physical, visale, garantme, organisation
    accepted_tenant_types: Optional[List[TenantType]] = []
    guarantor_income_multiple: Optional[Decimal] = Field(
        None, ge=Decimal("0"), le=Decimal("99.9")
    )  # e.g. 3.0 = tenant income must be >= 3x rent; bounded to the DECIMAL(3,1) column's range

    # French Compliance (Loi ALUR / Loi ELAN)
    dpe_rating: Optional[str] = Field(None, pattern=r'^[A-G]$')  # Energy performance A-G
    dpe_value: Optional[int] = Field(None, ge=0)  # kWh/m²/year
    ges_rating: Optional[str] = Field(None, pattern=r'^[A-G]$')  # Greenhouse gas A-G
    ges_value: Optional[int] = Field(None, ge=0)  # kg CO2/m²/year
    surface_type: Optional[str] = None  # 'standard' or 'loi_carrez'
    construction_year: Optional[int] = Field(None, ge=1800, le=2100)
    # Rent control (encadrement des loyers) — mandatory in Paris, Lyon, Lille, etc.
    loyer_reference: Optional[Decimal] = Field(None, ge=Decimal("0"))  # Reference rent €/m²
    loyer_reference_majore: Optional[Decimal] = Field(None, ge=Decimal("0"))  # Max reference rent €/m²
    complement_de_loyer: Optional[Decimal] = Field(None, ge=Decimal("0"))  # Justified supplement
    complement_de_loyer_justification: Optional[str] = None  # Why supplement is charged
    # DPE F/G rent freeze — loi Climat (since 24/08/2022 mainland, 01/07/2024 DOM)
    previous_tenant_rent: Optional[Decimal] = Field(None, ge=Decimal("0"))  # Last tenant’s rent HC
    is_overseas_dom: bool = False  # True for Guadeloupe, Martinique, Guyane, La Réunion, Mayotte
    # Natural risks
    natural_risks_compliant: bool = False  # ERP/ERNMT report provided
    # An agency's fees charged to the tenant (services/agency_rules.py)
    agency_fee_zone: Optional[Literal["tres_tendue", "tendue", "autre"]] = None
    charges_mode: Optional[Literal["provisions", "forfait", "reel"]] = None
    agency_fee: Optional[Decimal] = Field(None, ge=Decimal("0"), le=Decimal("99999"))
    agency_inventory_fee: Optional[Decimal] = Field(None, ge=Decimal("0"), le=Decimal("99999"))
    # Written here, read only through routers/home_owners.py: a listing is public.
    owner: Optional[HomeOwner] = None

    @field_validator("title", "description", "charges_description", mode="before")
    @classmethod
    def sanitize_strings(cls, v):
        if v is None:
            return v
        if not isinstance(v, str):
            return v
        from app.core.sanitize import sanitize_html
        return sanitize_html(v)

    @field_validator("dpe_rating", "ges_rating", mode="before")
    @classmethod
    def empty_to_none(cls, v):
        if v == "":
            return None
        return v


class PropertyUpdate(BaseModel):
    """Schema for updating a property"""

    title: Optional[str] = Field(None, min_length=10, max_length=200)
    description: Optional[str] = None
    property_type: Optional[str] = None

    address_line1: Optional[str] = None
    address_line2: Optional[str] = None
    city: Optional[str] = None
    postal_code: Optional[str] = None

    bedrooms: Optional[int] = Field(None, ge=0)
    bathrooms: Optional[Decimal] = Field(None, ge=Decimal("0"))
    size_sqm: Optional[Decimal] = Field(None, gt=Decimal("0"), le=Decimal("1000"))
    floor_number: Optional[int] = None
    furnished: Optional[bool] = None
    is_colocation: Optional[bool] = None

    accommodation_capacity: Optional[int] = Field(None, gt=0)
    rooms_count: Optional[int] = Field(None, gt=0)
    living_room_type: Optional[str] = None
    kitchen_type: Optional[str] = None
    room_details: Optional[List[dict]] = None

    monthly_rent: Optional[Decimal] = Field(None, gt=Decimal("0"))
    deposit: Optional[Decimal] = Field(None, ge=Decimal("0"))
    deposit_due: Literal["signing", "keys"] = "signing"  # not Optional: null is refused, left out is ignored
    charges: Optional[Decimal] = Field(None, ge=Decimal("0"))
    charges_included: Optional[bool] = None
    charges_description: Optional[str] = None

    available_from: Optional[date] = None
    lease_duration_months: Optional[int] = Field(None, gt=0)

    amenities: Optional[List[str]] = None
    custom_amenities: Optional[List[str]] = None
    public_transport: Optional[List[str]] = None
    nearby_landmarks: Optional[List[str]] = None

    utilities_included: Optional[List[str]] = None
    caf_eligible: Optional[bool] = None
    guarantor_required: Optional[bool] = None
    accepted_guarantor_types: Optional[List[str]] = None
    accepted_tenant_types: Optional[List[TenantType]] = None
    guarantor_income_multiple: Optional[Decimal] = Field(None, ge=Decimal("0"), le=Decimal("99.9"))

    # French Compliance
    dpe_rating: Optional[str] = Field(None, pattern=r'^[A-G]$')
    dpe_value: Optional[int] = Field(None, ge=0)
    ges_rating: Optional[str] = Field(None, pattern=r'^[A-G]$')
    ges_value: Optional[int] = Field(None, ge=0)
    surface_type: Optional[str] = None
    construction_year: Optional[int] = Field(None, ge=1800, le=2100)
    loyer_reference: Optional[Decimal] = Field(None, ge=Decimal("0"))
    loyer_reference_majore: Optional[Decimal] = Field(None, ge=Decimal("0"))
    complement_de_loyer: Optional[Decimal] = Field(None, ge=Decimal("0"))
    complement_de_loyer_justification: Optional[str] = None
    natural_risks_compliant: Optional[bool] = None
    # DPE F/G rent freeze
    previous_tenant_rent: Optional[Decimal] = Field(None, ge=Decimal("0"))
    is_overseas_dom: Optional[bool] = None
    # An agency's fees charged to the tenant (services/agency_rules.py)
    agency_fee_zone: Optional[Literal["tres_tendue", "tendue", "autre"]] = None
    charges_mode: Optional[Literal["provisions", "forfait", "reel"]] = None
    agency_fee: Optional[Decimal] = Field(None, ge=Decimal("0"), le=Decimal("99999"))
    agency_inventory_fee: Optional[Decimal] = Field(None, ge=Decimal("0"), le=Decimal("99999"))
    # Written here, read only through routers/home_owners.py: a listing is public.
    owner: Optional[HomeOwner] = None
    # Walk-through answers as {space: {item: state}}; checked against the catalogue
    # and dated by the update handler, not stored as sent.
    walkthrough_answers: Optional[dict] = None
    flatmates: Optional[dict] = None

    @field_validator("title", "description", "charges_description", mode="before")
    @classmethod
    def sanitize_strings(cls, v):
        if v is None:
            return v
        if not isinstance(v, str):
            return v
        from app.core.sanitize import sanitize_html
        return sanitize_html(v)

    @field_validator("dpe_rating", "ges_rating", mode="before")
    @classmethod
    def empty_to_none(cls, v):
        if v == "":
            return None
        return v


class PropertyResponse(BaseModel):
    """Schema for property response"""

    id: UUID
    landlord_id: UUID

    title: str
    description: Optional[str]
    property_type: Optional[str]  # the column allows none: one such row must not break the whole list

    # None for anyone who may not see the street (services/listing_privacy.py)
    address_line1: Optional[str]
    address_line2: Optional[str]
    city: str
    postal_code: str
    country: str
    latitude: Optional[Decimal]
    longitude: Optional[Decimal]

    bedrooms: int = 0
    bathrooms: Optional[Decimal] = None
    size_sqm: Optional[Decimal] = None
    floor_number: Optional[int] = None
    furnished: bool = False
    is_colocation: bool = False

    accommodation_capacity: Optional[int] = None
    rooms_count: Optional[int] = None
    living_room_type: Optional[str] = None
    kitchen_type: Optional[str] = None
    room_details: Optional[List[dict]] = []

    monthly_rent: Decimal = Decimal("0")
    deposit: Optional[Decimal] = None
    deposit_due: Optional[str] = None
    charges: Optional[Decimal] = None
    charges_included: bool = False
    charges_description: Optional[str] = None

    available_from: Optional[date] = None
    lease_duration_months: Optional[int] = None

    amenities: Optional[list] = []
    custom_amenities: Optional[list] = []
    walkthrough_answers: Optional[dict] = None
    flatmates: Optional[dict] = None
    # Decree categories the owner's answers leave open (keys of
    # lease_rules.FURNISHED_REQUIRED_ITEMS); both empty for a listing not offered furnished.
    furnished_missing: List[str] = []
    furnished_unanswered: List[str] = []

    @model_validator(mode="after")
    def _household_card_for_shared_homes_only(self):
        # Never served for a home that is not shared, however the row was changed.
        if not self.is_colocation:
            self.flatmates = None
        return self

    @model_validator(mode="after")
    def _furnished_gaps(self):
        if self.furnished:
            from app.services.walkthrough_catalogue import bedroom_count, furnished_gaps
            gaps = furnished_gaps(self.walkthrough_answers, bedroom_count(self.room_details))
            self.furnished_missing, self.furnished_unanswered = gaps["missing"], gaps["unanswered"]
        else:
            self.furnished_missing, self.furnished_unanswered = [], []
        return self

    public_transport: Optional[list] = []
    nearby_landmarks: Optional[list] = []

    utilities_included: Optional[list] = []
    caf_eligible: bool = False
    guarantor_required: bool = False
    accepted_guarantor_types: Optional[list] = []
    accepted_tenant_types: Optional[list] = []
    guarantor_income_multiple: Optional[Decimal] = None

    # French Compliance
    dpe_rating: Optional[str] = None
    dpe_value: Optional[int] = None
    ges_rating: Optional[str] = None
    ges_value: Optional[int] = None
    surface_type: Optional[str] = None
    construction_year: Optional[int] = None
    loyer_reference: Optional[Decimal] = None
    loyer_reference_majore: Optional[Decimal] = None
    complement_de_loyer: Optional[Decimal] = None
    complement_de_loyer_justification: Optional[str] = None
    natural_risks_compliant: bool = False
    # DPE F/G rent freeze
    previous_tenant_rent: Optional[Decimal] = None
    is_overseas_dom: bool = False

    by_agency: bool = False
    agency_name: Optional[str] = None  # on the detail endpoint only, once the agency is approved
    agency_fee_zone: Optional[str] = None
    charges_mode: Optional[str] = None
    agency_fee: Optional[Decimal] = None
    agency_inventory_fee: Optional[Decimal] = None

    photos: Optional[list] = []
    is_saved: bool = False
    ownership_verified: bool = False

    # Trust line (WP1): first name only + identity verification state — never full PII
    landlord_first_name: Optional[str] = None
    landlord_identity_verified: bool = False
    # Landlord card (WP3): populated on the detail endpoint only
    landlord_bio: Optional[str] = None
    landlord_member_since: Optional[datetime] = None

    status: str = "draft"
    views_count: int = 0
    lease_duration_months: Optional[int] = None

    created_at: datetime
    updated_at: Optional[datetime]
    published_at: Optional[datetime]

    # Matching Details (Optional)
    match_score: Optional[int] = None
    match_breakdown: Optional[dict] = None

    class Config:
        from_attributes = True

    @computed_field
    @property
    def is_zone_tendue(self) -> bool:
        from app.services.zone_tendue import is_zone_tendue as check_zone_tendue
        return check_zone_tendue(self.postal_code)

    @computed_field
    @property
    def colocation_summary(self) -> Optional[dict]:
        """Derived from room_details, not stored — avoids a second source of
        truth for counts/pricing that the wizard already writes per room."""
        if not self.is_colocation or not self.room_details:
            return None
        rents = [
            r.get("monthly_rent") for r in self.room_details
            if isinstance(r, dict) and r.get("monthly_rent")
        ]
        available = sum(
            1 for r in self.room_details
            if isinstance(r, dict) and r.get("status") != "occupied"
        )
        return {
            "total_rooms": len(self.room_details),
            "available_rooms": available,
            "min_room_rent": min(rents) if rents else None,
        }


class MediaSessionCreate(BaseModel):
    """Schema for creating a media capture session"""

    property_id: UUID


class MediaSessionResponse(BaseModel):
    """Schema for media session response"""

    id: UUID
    property_id: UUID
    verification_code: str
    capture_url: str
    expires_at: datetime
    target_address: str
    target_latitude: Optional[Decimal] = None
    target_longitude: Optional[Decimal] = None
    gps_radius_meters: int = 500
    location_verified: bool = False
    room_index: Optional[int] = None
    room_label: Optional[str] = None
    # Room info for capture page room selector
    rooms: Optional[list] = None

    class Config:
        from_attributes = True


class MediaUploadMetadata(BaseModel):
    """Metadata sent with media upload"""

    media_type: str = "photo"  # 'photo' or 'video'
    latitude: Optional[Decimal] = None
    longitude: Optional[Decimal] = None
    gps_accuracy: Optional[float] = None  # meters
    captured_at: Optional[datetime] = None
    device_id: Optional[str] = None
    watermark_address: str = ""
    room_index: Optional[int] = None  # which room this media belongs to
    room_label: Optional[str] = None


class PropertyMatchResponse(PropertyResponse):
    """Schema for property response with match details"""
    match_score: Optional[int]
    match_breakdown: Optional[dict]


ShortText = Annotated[str, Field(max_length=2000)]  # room for the "Routes" line of a big city
ShortList = Annotated[List[ShortText], Field(max_length=50)]


class DescriptionGenerationRequest(BaseModel):
    """What a description may be written from. The street and the rent are left out on
    purpose: the text is public."""

    property_type: ShortText
    city: Optional[ShortText] = ""
    size_sqm: Optional[float] = None
    bedrooms: Optional[int] = None
    bathrooms: Optional[float] = None
    furnished: Optional[bool] = None
    amenities: Optional[ShortList] = []
    custom_amenities: Optional[ShortList] = []
    public_transport: Optional[ShortList] = []
    nearby_landmarks: Optional[ShortList] = []
    language: Optional[str] = "en"


