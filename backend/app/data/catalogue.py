import json
from dataclasses import dataclass
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Any


@dataclass(frozen=True)
class MaterialOption:
    code: str
    name: str


@dataclass(frozen=True)
class DiscountTier:
    min_quantity: int
    max_quantity: int | None
    rate: Decimal


@dataclass(frozen=True)
class LeadTime:
    multiplier: Decimal
    delivery_days: int
    label: str = ""


@dataclass(frozen=True)
class Catalogue:
    materials: dict[str, Decimal]
    material_options: tuple[MaterialOption, ...]
    setup_fee: Decimal
    machining_cost_per_part: Decimal
    max_size_mm: tuple[int, int, int]
    discount_tiers: tuple[DiscountTier, ...]
    lead_times: dict[str, LeadTime]


def _decimal(value: object, field: str) -> Decimal:
    if not isinstance(value, str):
        raise ValueError(f"{field} must be a decimal string")
    try:
        result = Decimal(value)
    except InvalidOperation as error:
        raise ValueError(f"{field} must be a valid decimal string") from error
    if not result.is_finite():
        raise ValueError(f"{field} must be finite")
    return result


def _positive_int(value: object, field: str) -> int:
    if isinstance(value, bool) or not isinstance(value, int) or value <= 0:
        raise ValueError(f"{field} must be a positive integer")
    return value


def load_catalogue(path: Path | None = None) -> Catalogue:
    catalogue_path = path or Path(__file__).with_name("catalogue.json")
    with catalogue_path.open(encoding="utf-8") as file:
        raw = json.load(file)

    material_options = tuple(
        MaterialOption(code=material["code"], name=material["name"])
        for material in raw["materials"]
    )
    materials = {
        material["code"]: _decimal(
            material["cost_per_cm3"], f"materials.{material['code']}"
        )
        for material in raw["materials"]
    }

    machining = raw["machining"]
    max_size = machining["max_size_mm"]
    if not isinstance(max_size, list) or len(max_size) != 3:
        raise ValueError("machining.max_size_mm must contain three dimensions")

    tiers = tuple(
        DiscountTier(
            min_quantity=_positive_int(tier["min_quantity"], "min_quantity"),
            max_quantity=(
                _positive_int(tier["max_quantity"], "max_quantity")
                if tier["max_quantity"] is not None
                else None
            ),
            rate=_decimal(tier["rate"], "discount rate"),
        )
        for tier in raw["discount_tiers"]
    )
    lead_times = {
        name: LeadTime(
            multiplier=_decimal(details["multiplier"], f"{name}.multiplier"),
            delivery_days=_positive_int(
                details["delivery_days"], f"{name}.delivery_days"
            ),
            label=details["label"],
        )
        for name, details in raw["lead_times"].items()
    }

    return Catalogue(
        materials=materials,
        material_options=material_options,
        setup_fee=_decimal(machining["setup_fee"], "machining.setup_fee"),
        machining_cost_per_part=_decimal(
            machining["cost_per_part"], "machining.cost_per_part"
        ),
        max_size_mm=tuple(
            _positive_int(dimension, "machining.max_size_mm")
            for dimension in max_size
        ),
        discount_tiers=tiers,
        lead_times=lead_times,
    )
