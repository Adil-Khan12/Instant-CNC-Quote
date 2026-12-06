from dataclasses import dataclass
from datetime import date, timedelta
from decimal import Decimal
from typing import Literal, Sequence

from app.data.catalogue import Catalogue
from app.services.pricing import DimensionValue, calculate_quotes


@dataclass(frozen=True)
class QuoteLine:
    code: str
    label: str
    amount: str
    kind: Literal["charge", "info"]


@dataclass(frozen=True)
class LeadTime:
    code: str
    label: str
    days: int


@dataclass(frozen=True)
class QuoteEstimate:
    lead_time: LeadTime
    estimated_delivery: date
    lines: tuple[QuoteLine, ...]
    total: str
    unit_price: str


@dataclass(frozen=True)
class QuoteResult:
    currency: Literal["USD"]
    quotes: tuple[QuoteEstimate, ...]


def build_quote(
    material: str,
    dimensions_mm: Sequence[DimensionValue],
    quantity: int,
    catalogue: Catalogue,
    today: date | None = None,
) -> QuoteResult:
    reference_date = today or date.today()
    calculated_quotes = calculate_quotes(material, dimensions_mm, quantity, catalogue)
    estimates = tuple(
        QuoteEstimate(
            lead_time=LeadTime(
                code=code,
                label=quote.lead_time_label,
                days=quote.delivery_days,
            ),
            estimated_delivery=reference_date + timedelta(days=quote.delivery_days),
            lines=tuple(
                QuoteLine(
                    code=line.code,
                    label=line.label,
                    amount=line.value,
                    kind=line.kind,
                )
                for line in quote.breakdown
            ),
            total=quote.total,
            unit_price=quote.unit_price,
        )
        for code, quote in calculated_quotes.items()
    )
    return QuoteResult(currency="USD", quotes=estimates)
