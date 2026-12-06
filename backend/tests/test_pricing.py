from dataclasses import replace
from decimal import Decimal

import pytest

from app.data.catalogue import Catalogue, DiscountTier, LeadTime, load_catalogue
from app.domain.exceptions import (
    ExceedsMaxSize,
    InvalidDimensions,
    InvalidQuantity,
    UnknownMaterial,
)
from app.services.pricing import BreakdownLine, calculate_quotes, round_money


@pytest.fixture(scope="module")
def catalogue() -> Catalogue:
    return load_catalogue()


def _line_values(lines: tuple[BreakdownLine, ...]) -> dict[str, str]:
    return {line.label: line.value for line in lines}


def test_worked_example_matches_exact_quote(catalogue: Catalogue) -> None:
    quote = calculate_quotes(
        "aluminium-6061", (50, 40, 20), 25, catalogue
    )["standard"]

    assert _line_values(quote.breakdown) == {
        "Volume": "40 cm³",
        "Per-part cost": "12.80",
        "Parts subtotal": "320.00",
        "Quantity discount": "-32.00",
        "Setup fee": "50.00",
        "Lead time adjustment": "0.00",
    }
    assert quote.total == "338.00"
    assert quote.unit_price == "13.52"
    assert quote.delivery_days == 5


def test_per_part_rounding_example_aluminium_33x21x17_quantity_100(
    catalogue: Catalogue,
) -> None:
    quote = calculate_quotes("aluminium-6061", (33, 21, 17), 100, catalogue)[
        "standard"
    ]
    lines = _line_values(quote.breakdown)

    assert lines["Per-part cost"] == "9.41"
    assert lines["Parts subtotal"] == "941.00"
    assert quote.total == "802.80"


def test_breakdown_marks_information_and_additive_charge_lines(
    catalogue: Catalogue,
) -> None:
    quote = calculate_quotes("aluminium-6061", (50, 40, 20), 25, catalogue)[
        "standard"
    ]

    assert [line.kind for line in quote.breakdown] == [
        "info",
        "info",
        "charge",
        "charge",
        "charge",
        "charge",
    ]


@pytest.mark.parametrize(
    ("lead_time", "expected_total", "expected_adjustment", "delivery_days"),
    [
        ("economy", "304.20", "-33.80", 10),
        ("expedited", "507.00", "169.00", 2),
    ],
)
def test_lead_time_applies_to_discounted_base_including_setup(
    catalogue: Catalogue,
    lead_time: str,
    expected_total: str,
    expected_adjustment: str,
    delivery_days: int,
) -> None:
    quote = calculate_quotes(
        "aluminium-6061", (50, 40, 20), 25, catalogue
    )[lead_time]

    assert _line_values(quote.breakdown)["Lead time adjustment"] == expected_adjustment
    assert quote.total == expected_total
    assert quote.delivery_days == delivery_days


@pytest.mark.parametrize(
    ("quantity", "expected_discount"),
    [
        (1, "0.00"),
        (9, "0.00"),
        (10, "-8.12"),
        (99, "-80.39"),
        (100, "-162.40"),
    ],
)
def test_discount_tier_boundaries(
    catalogue: Catalogue, quantity: int, expected_discount: str
) -> None:
    quote = calculate_quotes("aluminium-6061", (10, 10, 10), quantity, catalogue)[
        "standard"
    ]

    assert _line_values(quote.breakdown)["Quantity discount"] == expected_discount


@pytest.mark.parametrize(
    ("material", "expected_per_part_cost"),
    [
        ("aluminium-6061", "8.12"),
        ("stainless-304", "8.30"),
        ("brass-c360", "8.25"),
        ("pom", "8.06"),
    ],
)
def test_each_catalogue_material_rate_is_used(
    catalogue: Catalogue, material: str, expected_per_part_cost: str
) -> None:
    quote = calculate_quotes(material, (10, 10, 10), 1, catalogue)["standard"]

    assert _line_values(quote.breakdown)["Per-part cost"] == expected_per_part_cost


def test_exact_maximum_dimensions_are_accepted(catalogue: Catalogue) -> None:
    quotes = calculate_quotes("aluminium-6061", (400, 400, 150), 1, catalogue)

    assert quotes["standard"].total == "2938.00"


@pytest.mark.parametrize(
    ("dimensions", "field"),
    [
        ((401, 400, 150), "dimensions_mm.length"),
        ((400, 401, 150), "dimensions_mm.width"),
        ((400, 400, 151), "dimensions_mm.height"),
    ],
)
def test_each_dimension_rejects_one_millimetre_over_limit(
    catalogue: Catalogue,
    dimensions: tuple[int, int, int],
    field: str,
) -> None:
    with pytest.raises(ExceedsMaxSize) as error:
        calculate_quotes("aluminium-6061", dimensions, 1, catalogue)

    assert error.value.field == field


@pytest.mark.parametrize(
    ("axis", "dimension", "field"),
    [
        (0, 0, "dimensions_mm.length"),
        (1, 0, "dimensions_mm.width"),
        (2, 0, "dimensions_mm.height"),
        (0, -1, "dimensions_mm.length"),
        (1, -1, "dimensions_mm.width"),
        (2, -1, "dimensions_mm.height"),
    ],
)
def test_zero_and_negative_dimensions_are_rejected(
    catalogue: Catalogue, axis: int, dimension: int, field: str
) -> None:
    dimensions = [10, 10, 10]
    dimensions[axis] = dimension

    with pytest.raises(InvalidDimensions) as error:
        calculate_quotes("aluminium-6061", dimensions, 1, catalogue)

    assert error.value.field == field


def test_wrong_dimension_count_has_field_information(catalogue: Catalogue) -> None:
    with pytest.raises(InvalidDimensions) as error:
        calculate_quotes("aluminium-6061", (10, 10), 1, catalogue)

    assert error.value.field == "dimensions_mm"


@pytest.mark.parametrize("quantity", [0, -1, 1.5, 2.0, True])
def test_invalid_quantities_are_rejected(catalogue: Catalogue, quantity: object) -> None:
    with pytest.raises(InvalidQuantity) as error:
        calculate_quotes("aluminium-6061", (10, 10, 10), quantity, catalogue)  # type: ignore[arg-type]

    assert error.value.field == "quantity"


def test_unknown_material_has_field_information(catalogue: Catalogue) -> None:
    with pytest.raises(UnknownMaterial) as error:
        calculate_quotes("titanium", (10, 10, 10), 1, catalogue)

    assert error.value.field == "material"


def test_setup_fee_is_not_discounted(catalogue: Catalogue) -> None:
    quote = calculate_quotes("aluminium-6061", (10, 10, 10), 100, catalogue)[
        "standard"
    ]
    lines = _line_values(quote.breakdown)

    assert lines["Parts subtotal"] == "812.00"
    assert lines["Quantity discount"] == "-162.40"
    assert lines["Setup fee"] == "50.00"
    assert quote.total == "699.60"


def test_charge_kind_lines_sum_to_total_for_every_lead_time(
    catalogue: Catalogue,
) -> None:
    quotes = calculate_quotes("brass-c360", (13, 27, 8), 11, catalogue)

    for quote in quotes.values():
        charge_total = sum(
            (Decimal(line.value) for line in quote.breakdown if line.kind == "charge"),
            start=Decimal("0"),
        )
        assert charge_total == Decimal(quote.total)


def test_rounding_uses_half_up_for_positive_and_negative_values() -> None:
    assert round_money(Decimal("1.005")) == Decimal("1.01")
    assert round_money(Decimal("-1.005")) == Decimal("-1.01")


def test_per_part_calculation_rounds_half_up_before_extending_quantity(
    catalogue: Catalogue,
) -> None:
    rounding_catalogue = replace(
        catalogue,
        materials={"rounding-test": Decimal("0.005")},
        machining_cost_per_part=Decimal("0"),
        setup_fee=Decimal("0"),
        discount_tiers=(DiscountTier(1, None, Decimal("0")),),
        lead_times={"standard": LeadTime(Decimal("1"), 5)},
    )

    quote = calculate_quotes("rounding-test", (10, 10, 10), 3, rounding_catalogue)[
        "standard"
    ]

    assert _line_values(quote.breakdown)["Per-part cost"] == "0.01"
    assert _line_values(quote.breakdown)["Parts subtotal"] == "0.03"
    assert quote.total == "0.03"
    assert quote.unit_price == "0.01"
