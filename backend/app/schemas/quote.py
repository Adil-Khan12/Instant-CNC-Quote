from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field


class QuoteRequest(BaseModel):
    material: str
    dimensions_mm: tuple[Decimal, Decimal, Decimal]
    quantity: int = Field(strict=True)


class QuoteLineItem(BaseModel):
    label: str
    value: str
    kind: Literal["charge", "info"]


class QuoteOptionResponse(BaseModel):
    lead_time: str = Field(serialization_alias="leadTime")
    line_items: list[QuoteLineItem] = Field(serialization_alias="lineItems")
    total: str
    unit_price: str = Field(serialization_alias="unitPrice")
    delivery_days: int = Field(serialization_alias="deliveryDays")


class QuoteResponse(BaseModel):
    quotes: list[QuoteOptionResponse]
