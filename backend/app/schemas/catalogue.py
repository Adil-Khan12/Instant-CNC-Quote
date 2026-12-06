from pydantic import BaseModel, Field


class MaterialResponse(BaseModel):
    code: str
    name: str


class MaxSizeResponse(BaseModel):
    length: int
    width: int
    height: int


class LeadTimeResponse(BaseModel):
    code: str
    label: str
    days: int


class DiscountTierResponse(BaseModel):
    min_quantity: int = Field(serialization_alias="minQuantity")
    max_quantity: int | None = Field(serialization_alias="maxQuantity")
    discount_percent: str = Field(serialization_alias="discountPercent")


class CatalogueResponse(BaseModel):
    materials: list[MaterialResponse]
    max_size: MaxSizeResponse = Field(serialization_alias="maxSize")
    lead_times: list[LeadTimeResponse] = Field(serialization_alias="leadTimes")
    discount_tiers: list[DiscountTierResponse] = Field(
        serialization_alias="discountTiers"
    )
