"""Who a home belongs to, in the words the lease uses. Asked when the home is posted."""

import re
from typing import Annotated, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

Siren = Annotated[str, StringConstraints(pattern=r"^[0-9]{9}$")]


class HomeOwner(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    kind: Literal["personne_physique", "sci_familiale", "personne_morale"]
    company_name: Optional[str] = Field(None, max_length=200)
    siren: Optional[Siren] = None

    @model_validator(mode="before")
    @classmethod
    def _digits_only(cls, data):
        if isinstance(data, dict) and isinstance(data.get("siren"), str):
            return {**data, "siren": re.sub(r"\s", "", data["siren"]) or None}
        return data

    @model_validator(mode="after")
    def _company(self) -> "HomeOwner":
        if self.kind == "personne_physique":
            self.company_name = self.siren = None
        elif not (self.company_name and self.siren):
            raise ValueError("A company needs its name and its SIREN number")
        return self
