from datetime import date
from typing import Annotated, Literal, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.models.inventory import InventoryType, ItemCondition


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


Short = Annotated[str, Field(max_length=120)]
Address = Annotated[str, Field(max_length=300)]


class Meter(_Strict):
    kind: Literal["cold_water", "hot_water", "electricity", "gas", "heat"]
    number: Short = ""
    reading: Short = ""


class Key(_Strict):
    what: Short = ""
    count: Optional[Annotated[int, Field(ge=0, le=99)]] = None


class Details(_Strict):
    """What the report says besides the rooms (décret 2016-382)."""
    visit_date: Optional[date] = None
    landlord_address: Address = ""
    representative: Address = ""  # someone sent in a party's place
    meters: Annotated[list[Meter], Field(max_length=10)] = []
    no_meters: bool = False
    keys: Annotated[list[Key], Field(max_length=20)] = []
    remarks: Annotated[str, Field(max_length=3000)] = ""
    # On the way out only
    tenant_new_address: Address = ""
    entry_date: Optional[date] = None


class Item(_Strict):
    id: UUID  # chosen by the page, so a photo can follow at once
    room: Annotated[str, Field(min_length=1, max_length=60)]
    name: Annotated[str, Field(min_length=1, max_length=120)]
    condition: Optional[ItemCondition] = None
    quantity: Optional[Annotated[int, Field(ge=0, le=999)]] = None
    notes: Annotated[str, Field(max_length=1000)] = ""


class Start(_Strict):
    lease_id: UUID
    type: Literal[InventoryType.MOVE_IN, InventoryType.MOVE_OUT]
    without_move_in: bool = False  # leave although the move-in report isn't signed


class Save(_Strict):
    version: int  # the one that was read
    details: Details
    items: Annotated[list[Item], Field(max_length=300)]


class CodeRequest(_Strict):
    document_hash: str  # of the file the signer opened


class SignRequest(CodeRequest):
    code: Annotated[str, Field(max_length=12)]
    consent: bool


class AdditionRequest(_Strict):
    text: Annotated[str, Field(min_length=5, max_length=1000)]
    heating: bool = False


class AdditionAnswer(_Strict):
    accepted: bool
    reason: Annotated[str, Field(max_length=1000)] = ""
