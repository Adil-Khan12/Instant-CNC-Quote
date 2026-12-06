from dataclasses import dataclass
from decimal import Decimal

from app.data.catalogue import Catalogue


@dataclass(frozen=True)
class MaterialInfo:
    code: str
    name: str


@dataclass(frozen=True)
class MaxSize:
    length: int
    width: int
    height: int


@dataclass(frozen=True)
class LeadTimeInfo:
    code: str
    label: str
    days: int


@dataclass(frozen=True)
class DiscountTierInfo:
    min_quantity: int
    max_quantity: int | None
    discount_percent: str


@dataclass(frozen=True)
class PublicCatalogue:
    materials: tuple[MaterialInfo, ...]
    max_size: MaxSize
    lead_times: tuple[LeadTimeInfo, ...]
    discount_tiers: tuple[DiscountTierInfo, ...]


def get_public_catalogue(catalogue: Catalogue) -> PublicCatalogue:
    length, width, height = catalogue.max_size_mm
    return PublicCatalogue(
        materials=tuple(
            MaterialInfo(code=material.code, name=material.name)
            for material in catalogue.material_options
        ),
        max_size=MaxSize(length=length, width=width, height=height),
        lead_times=tuple(
            LeadTimeInfo(code=code, label=lead_time.label, days=lead_time.delivery_days)
            for code, lead_time in catalogue.lead_times.items()
        ),
        discount_tiers=tuple(
            DiscountTierInfo(
                min_quantity=tier.min_quantity,
                max_quantity=tier.max_quantity,
                discount_percent=_percentage_string(tier.rate * Decimal("100")),
            )
            for tier in catalogue.discount_tiers
        ),
    )


def _percentage_string(value: Decimal) -> str:
    formatted = format(value, "f")
    if "." in formatted:
        formatted = formatted.rstrip("0").rstrip(".")
    return formatted or "0"
