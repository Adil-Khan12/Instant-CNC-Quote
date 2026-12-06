from datetime import date, timedelta
from decimal import Decimal

from fastapi.testclient import TestClient
from httpx import Response
import pytest

from app.api import quote as quote_api
from app.main import app

client = TestClient(app)
QUOTE_REQUEST = {
    "material": "aluminium-6061",
    "quantity": 25,
    "dimensionsMm": {"length": 50, "width": 40, "height": 20},
}


def _assert_error_shape(
    response: Response,
    status_code: int,
    error_code: str,
    expected_fields: set[tuple[str, str]],
) -> None:
    assert response.status_code == status_code
    body = response.json()
    assert set(body) == {"error"}
    error = body["error"]
    assert set(error) == {"code", "message", "fields"}
    assert error["code"] == error_code
    assert error["message"]
    assert {
        (field["field"], field["code"]) for field in error["fields"]
    } == expected_fields
    for field in error["fields"]:
        assert set(field) == {"field", "code", "message"}
        assert field["message"]


def _assert_validation_error(
    response: Response,
    expected_fields: set[tuple[str, str]],
) -> None:
    _assert_error_shape(response, 422, "validation_error", expected_fields)


def test_catalogue_returns_frontend_fields_without_pricing_costs() -> None:
    response = client.get("/api/catalogue")

    assert response.status_code == 200
    catalogue = response.json()
    assert catalogue["materials"] == [
        {"code": "aluminium-6061", "name": "Aluminium 6061"},
        {"code": "stainless-304", "name": "Stainless Steel 304"},
        {"code": "brass-c360", "name": "Brass C360"},
        {"code": "pom", "name": "POM"},
    ]
    assert catalogue["maxSize"] == {"length": 400, "width": 400, "height": 150}
    assert catalogue["leadTimes"] == [
        {"code": "economy", "label": "Economy", "days": 10},
        {"code": "standard", "label": "Standard", "days": 5},
        {"code": "expedited", "label": "Expedited", "days": 2},
    ]
    assert catalogue["discountTiers"] == [
        {"minQuantity": 1, "maxQuantity": 9, "discountPercent": "0"},
        {"minQuantity": 10, "maxQuantity": 99, "discountPercent": "10"},
        {"minQuantity": 100, "maxQuantity": None, "discountPercent": "20"},
    ]
    assert "cost" not in response.text.lower()
    assert "setupfee" not in response.text.lower()


def test_quote_endpoint_matches_worked_example_and_estimates_delivery_dates() -> None:
    today = date.today()
    response = client.post("/api/quotes", json=QUOTE_REQUEST)

    assert response.status_code == 200
    result = response.json()
    assert result["currency"] == "USD"
    quotes = {
        quote["leadTime"]["code"]: quote
        for quote in result["quotes"]
    }

    standard = quotes["standard"]
    assert standard["leadTime"] == {
        "code": "standard",
        "label": "Standard",
        "days": 5,
    }
    assert standard["estimatedDelivery"] == (today + timedelta(days=5)).isoformat()
    assert standard["lines"] == [
        {
            "code": "volume",
            "label": "Volume",
            "amount": "40 cm³",
            "kind": "info",
        },
        {
            "code": "per_part_cost",
            "label": "Per-part cost",
            "amount": "12.80",
            "kind": "info",
        },
        {
            "code": "parts_subtotal",
            "label": "Parts subtotal",
            "amount": "320.00",
            "kind": "charge",
        },
        {
            "code": "quantity_discount",
            "label": "Quantity discount",
            "amount": "-32.00",
            "kind": "charge",
        },
        {
            "code": "setup_fee",
            "label": "Setup fee",
            "amount": "50.00",
            "kind": "charge",
        },
        {
            "code": "lead_time_adjustment",
            "label": "Lead time adjustment",
            "amount": "0.00",
            "kind": "charge",
        },
    ]
    assert standard["total"] == "338.00"
    assert standard["unitPrice"] == "13.52"
    assert quotes["economy"]["total"] == "304.20"
    assert quotes["expedited"]["total"] == "507.00"


def test_charge_lines_sum_to_total_for_each_lead_time() -> None:
    result = client.post("/api/quotes", json=QUOTE_REQUEST).json()

    for quote in result["quotes"]:
        charge_total = sum(
            (
                Decimal(line["amount"])
                for line in quote["lines"]
                if line["kind"] == "charge"
            ),
            start=Decimal("0"),
        )
        assert charge_total == Decimal(quote["total"])


def test_missing_fields_have_camel_case_paths() -> None:
    response = client.post("/api/quotes", json={})

    _assert_validation_error(
        response,
        {
            ("material", "required"),
            ("quantity", "required"),
            ("dimensionsMm", "required"),
        },
    )


def test_missing_nested_dimension_reports_camel_case_path() -> None:
    response = client.post(
        "/api/quotes",
        json={"material": "aluminium-6061", "quantity": 1, "dimensionsMm": {}},
    )

    _assert_validation_error(
        response,
        {
            ("dimensionsMm.length", "required"),
            ("dimensionsMm.width", "required"),
            ("dimensionsMm.height", "required"),
        },
    )


def test_wrong_quantity_type_has_consistent_error_shape() -> None:
    response = client.post(
        "/api/quotes",
        json={**QUOTE_REQUEST, "quantity": "25"},
    )

    _assert_validation_error(response, {("quantity", "invalid_type")})


def test_boolean_quantity_is_rejected() -> None:
    response = client.post("/api/quotes", json={**QUOTE_REQUEST, "quantity": True})

    _assert_validation_error(response, {("quantity", "invalid_type")})


def test_null_quantity_is_rejected() -> None:
    response = client.post("/api/quotes", json={**QUOTE_REQUEST, "quantity": None})

    _assert_validation_error(response, {("quantity", "invalid_type")})


def test_quantity_above_cap_is_rejected() -> None:
    response = client.post(
        "/api/quotes",
        json={**QUOTE_REQUEST, "quantity": 100_001},
    )

    _assert_validation_error(response, {("quantity", "exceeds_max")})
    assert response.json()["error"]["fields"][0]["message"] == (
        "Quantity must be at most 100000"
    )


def test_quantity_at_cap_is_accepted() -> None:
    response = client.post(
        "/api/quotes",
        json={**QUOTE_REQUEST, "quantity": 100_000},
    )

    assert response.status_code == 200
    assert len(response.json()["quotes"]) == 3


def test_wrong_dimension_type_has_consistent_error_shape() -> None:
    response = client.post(
        "/api/quotes",
        json={
            **QUOTE_REQUEST,
            "dimensionsMm": {**QUOTE_REQUEST["dimensionsMm"], "height": "tall"},
        },
    )

    _assert_validation_error(
        response, {("dimensionsMm.height", "invalid_type")}
    )


@pytest.mark.parametrize(
    ("dimension_json", "expected_code"),
    [
        ("NaN", "invalid_value"),
        ("Infinity", "invalid_value"),
        ("9" * 5000, "exceeds_max"),
    ],
)
def test_non_finite_and_huge_dimensions_return_422(
    dimension_json: str,
    expected_code: str,
) -> None:
    response = client.post(
        "/api/quotes",
        content=(
            '{"material":"aluminium-6061","quantity":25,"dimensionsMm":'
            '{"length":'
            + dimension_json
            + ',"width":40,"height":20}}'
        ),
        headers={"Content-Type": "application/json"},
    )

    _assert_validation_error(
        response,
        {("dimensionsMm.length", expected_code)},
    )


def test_dimension_json_numbers_preserve_decimal_precision() -> None:
    response = client.post(
        "/api/quotes",
        content=(
            '{"material":"aluminium-6061","quantity":25,"dimensionsMm":'
            '{"length":400.0000000000000001,"width":40,"height":20}}'
        ),
        headers={"Content-Type": "application/json"},
    )

    _assert_validation_error(
        response,
        {("dimensionsMm.length", "exceeds_max")},
    )


def test_zero_quantity_is_rejected_with_field_error() -> None:
    response = client.post("/api/quotes", json={**QUOTE_REQUEST, "quantity": 0})

    _assert_validation_error(response, {("quantity", "invalid_value")})


def test_negative_quantity_is_rejected_with_field_error() -> None:
    response = client.post("/api/quotes", json={**QUOTE_REQUEST, "quantity": -1})

    _assert_validation_error(response, {("quantity", "invalid_value")})


def test_zero_dimension_is_rejected_with_camel_case_field_error() -> None:
    dimensions = {**QUOTE_REQUEST["dimensionsMm"], "height": 0}
    response = client.post(
        "/api/quotes",
        json={**QUOTE_REQUEST, "dimensionsMm": dimensions},
    )

    _assert_validation_error(
        response, {("dimensionsMm.height", "invalid_value")}
    )


def test_negative_dimension_is_rejected_with_camel_case_field_error() -> None:
    dimensions = {**QUOTE_REQUEST["dimensionsMm"], "width": -1}
    response = client.post(
        "/api/quotes",
        json={**QUOTE_REQUEST, "dimensionsMm": dimensions},
    )

    _assert_validation_error(
        response, {("dimensionsMm.width", "invalid_value")}
    )


def test_unknown_material_has_consistent_error_shape() -> None:
    response = client.post(
        "/api/quotes",
        json={**QUOTE_REQUEST, "material": "titanium"},
    )

    _assert_validation_error(response, {("material", "unknown_material")})


@pytest.mark.parametrize(
    ("axis", "dimension", "field", "message"),
    [
        ("length", 401, "dimensionsMm.length", "Length must be at most 400 mm"),
        ("width", 401, "dimensionsMm.width", "Width must be at most 400 mm"),
        ("height", 151, "dimensionsMm.height", "Height must be at most 150 mm"),
    ],
)
def test_part_larger_than_max_size_has_axis_specific_errors(
    axis: str,
    dimension: int,
    field: str,
    message: str,
) -> None:
    response = client.post(
        "/api/quotes",
        json={
            **QUOTE_REQUEST,
            "dimensionsMm": {
                **QUOTE_REQUEST["dimensionsMm"],
                axis: dimension,
            },
        },
    )
    _assert_validation_error(response, {(field, "exceeds_max")})
    assert response.json()["error"]["fields"][0]["message"] == message


def test_multiple_oversized_dimensions_return_separate_field_errors() -> None:
    response = client.post(
        "/api/quotes",
        json={
            **QUOTE_REQUEST,
            "dimensionsMm": {
                "length": 401,
                "width": 40,
                "height": 151,
            },
        },
    )

    _assert_validation_error(
        response,
        {
            ("dimensionsMm.length", "exceeds_max"),
            ("dimensionsMm.height", "exceeds_max"),
        },
    )


def test_malformed_json_has_consistent_error_shape() -> None:
    response = client.post(
        "/api/quotes",
        content='{"material":',
        headers={"Content-Type": "application/json"},
    )

    _assert_validation_error(response, {("body", "malformed_json")})


def test_unhandled_exception_returns_consistent_500_error_shape(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def fail_quote(*args: object, **kwargs: object) -> None:
        raise RuntimeError("internal detail")

    monkeypatch.setattr(quote_api, "build_quote", fail_quote)
    test_client = TestClient(app, raise_server_exceptions=False)
    response = test_client.post("/api/quotes", json=QUOTE_REQUEST)

    _assert_error_shape(response, 500, "internal_error", set())
    assert response.json()["error"]["message"] == "An unexpected server error occurred"
