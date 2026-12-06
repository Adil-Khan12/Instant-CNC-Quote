from datetime import date
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class DimensionsRequest(BaseModel):
    length: Decimal
    width: Decimal
    height: Decimal


class QuoteRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    material: str
    quantity: int = Field(strict=True)
    dimensions_mm: DimensionsRequest = Field(alias="dimensionsMm")


class QuoteLineItem(BaseModel):
    code: str
    label: str
    amount: str
    kind: Literal["charge", "info"]


class LeadTimeResponse(BaseModel):
    code: str
    label: str
    days: int


class QuoteOptionResponse(BaseModel):
    lead_time: LeadTimeResponse = Field(serialization_alias="leadTime")
    estimated_delivery: date = Field(serialization_alias="estimatedDelivery")
    lines: list[QuoteLineItem]
    total: str
    unit_price: str = Field(serialization_alias="unitPrice")


class QuoteResponse(BaseModel):
    currency: Literal["USD"]
    quotes: list[QuoteOptionResponse]
