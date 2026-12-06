from dataclasses import dataclass
from decimal import ROUND_HALF_UP, Decimal, InvalidOperation
from typing import Literal, Sequence

from app.data.catalogue import Catalogue, LeadTime
from app.domain.exceptions import (
    ExceedsMaxSize,
    InvalidDimensions,
    InvalidQuantity,
    MultiplePricingValidationErrors,
    PricingValidationError,
    UnknownMaterial,
)

MONEY_QUANTUM = Decimal("0.01")
MAX_QUANTITY = 100_000
DIMENSION_NAMES = ("length", "width", "height")
DimensionValue = Decimal | int | float | str


@dataclass(frozen=True)
class BreakdownLine:
    code: str
    label: str
    value: str
    kind: Literal["charge", "info"]


@dataclass(frozen=True)
class QuoteOption:
    lead_time: str
    lead_time_label: str
    breakdown: tuple[BreakdownLine, ...]
    total: str
    unit_price: str
    delivery_days: int


def round_money(amount: Decimal) -> Decimal:
    return amount.quantize(MONEY_QUANTUM, rounding=ROUND_HALF_UP)


def _money_string(amount: Decimal) -> str:
    return f"{round_money(amount):.2f}"


def _decimal_string(amount: Decimal) -> str:
    value = format(amount, "f")
    if "." in value:
        value = value.rstrip("0").rstrip(".")
    return value or "0"


def _parse_dimensions(
    dimensions_mm: Sequence[DimensionValue],
    catalogue: Catalogue,
) -> tuple[Decimal, Decimal, Decimal]:
    if isinstance(dimensions_mm, (str, bytes)) or len(dimensions_mm) != 3:
        raise InvalidDimensions(
            "dimensions_mm", "Provide length, width, and height in millimetres"
        )

    parsed: list[Decimal] = []
    errors: list[PricingValidationError] = []
    for axis, raw_value, maximum in zip(
        DIMENSION_NAMES, dimensions_mm, catalogue.max_size_mm
    ):
        if isinstance(raw_value, bool):
            errors.append(
                InvalidDimensions(
                    f"dimensions_mm.{axis}",
                    f"{axis.capitalize()} must be greater than 0 mm",
                )
            )
            parsed.append(Decimal("0"))
            continue
        try:
            value = Decimal(str(raw_value))
        except (InvalidOperation, ValueError):
            errors.append(
                InvalidDimensions(
                    f"dimensions_mm.{axis}",
                    f"{axis.capitalize()} must be a valid number",
                )
            )
            parsed.append(Decimal("0"))
            continue
        if not value.is_finite() or value <= 0:
            errors.append(
                InvalidDimensions(
                    f"dimensions_mm.{axis}",
                    f"{axis.capitalize()} must be greater than 0 mm",
                )
            )
            parsed.append(Decimal("0"))
            continue
        if value > maximum:
            errors.append(ExceedsMaxSize(f"dimensions_mm.{axis}", str(value), maximum))
        parsed.append(value)
    if errors:
        if len(errors) == 1:
            raise errors[0]
        raise MultiplePricingValidationErrors(errors)
    return parsed[0], parsed[1], parsed[2]


def _discount_rate(quantity: int, catalogue: Catalogue) -> Decimal:
    for tier in catalogue.discount_tiers:
        if quantity >= tier.min_quantity and (
            tier.max_quantity is None or quantity <= tier.max_quantity
        ):
            return tier.rate
    raise ValueError(f"No quantity discount tier configured for quantity {quantity}")


def _quote_for_lead_time(
    lead_time_name: str,
    lead_time: LeadTime,
    volume_cm3: Decimal,
    per_part_cost: Decimal,
    quantity: int,
    discount_rate: Decimal,
    catalogue: Catalogue,
) -> QuoteOption:
    parts_subtotal = round_money(per_part_cost * quantity)
    discount = round_money(parts_subtotal * discount_rate)
    if discount:
        discount = -discount
    else:
        discount = Decimal("0.00")
    setup_fee = round_money(catalogue.setup_fee)
    discounted_base = round_money(parts_subtotal + discount + setup_fee)
    total = round_money(discounted_base * lead_time.multiplier)
    lead_time_adjustment = round_money(total - discounted_base)
    unit_price = round_money(total / quantity)

    breakdown = (
        BreakdownLine(
            "volume", "Volume", f"{_decimal_string(volume_cm3)} cm³", "info"
        ),
        BreakdownLine(
            "per_part_cost", "Per-part cost", _money_string(per_part_cost), "info"
        ),
        BreakdownLine(
            "parts_subtotal", "Parts subtotal", _money_string(parts_subtotal), "charge"
        ),
        BreakdownLine(
            "quantity_discount", "Quantity discount", _money_string(discount), "charge"
        ),
        BreakdownLine("setup_fee", "Setup fee", _money_string(setup_fee), "charge"),
        BreakdownLine(
            "lead_time_adjustment",
            "Lead time adjustment",
            _money_string(lead_time_adjustment),
            "charge",
        ),
    )
    return QuoteOption(
        lead_time=lead_time_name,
        lead_time_label=lead_time.label,
        breakdown=breakdown,
        total=_money_string(total),
        unit_price=_money_string(unit_price),
        delivery_days=lead_time.delivery_days,
    )


def calculate_quotes(
    material: str,
    dimensions_mm: Sequence[DimensionValue],
    quantity: int,
    catalogue: Catalogue,
) -> dict[str, QuoteOption]:
    if material not in catalogue.materials:
        raise UnknownMaterial(material)
    if type(quantity) is not int or quantity <= 0:
        raise InvalidQuantity("Quantity must be a positive integer")
    if quantity > MAX_QUANTITY:
        raise InvalidQuantity(
            f"Quantity must be at most {MAX_QUANTITY}",
            code="exceeds_max",
        )

    length, width, height = _parse_dimensions(dimensions_mm, catalogue)
    volume_cm3 = length * width * height / Decimal("1000")
    per_part_cost = round_money(
        volume_cm3 * catalogue.materials[material]
        + catalogue.machining_cost_per_part
    )
    discount_rate = _discount_rate(quantity, catalogue)

    return {
        name: _quote_for_lead_time(
            name,
            lead_time,
            volume_cm3,
            per_part_cost,
            quantity,
            discount_rate,
            catalogue,
        )
        for name, lead_time in catalogue.lead_times.items()
    }
