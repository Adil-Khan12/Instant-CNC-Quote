from decimal import Decimal

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)
QUOTE_REQUEST = {
    "material": "aluminium-6061",
    "dimensions_mm": [50, 40, 20],
    "quantity": 25,
}


def test_quote_endpoint_returns_all_options_with_explicit_line_kinds() -> None:
    response = client.post("/api/quote", json=QUOTE_REQUEST)

    assert response.status_code == 200
    quotes = response.json()["quotes"]
    assert [quote["leadTime"] for quote in quotes] == [
        "economy",
        "standard",
        "expedited",
    ]

    standard = quotes[1]
    assert standard["total"] == "338.00"
    assert standard["unitPrice"] == "13.52"
    assert standard["deliveryDays"] == 5
    assert [line["kind"] for line in standard["lineItems"]] == [
        "info",
        "info",
        "charge",
        "charge",
        "charge",
        "charge",
    ]
    assert standard["lineItems"][0] == {
        "label": "Volume",
        "value": "40 cm³",
        "kind": "info",
    }


def test_api_charge_line_items_sum_to_total_for_every_lead_time() -> None:
    response = client.post("/api/quote", json=QUOTE_REQUEST)

    for quote in response.json()["quotes"]:
        charge_total = sum(
            (
                Decimal(line["value"])
                for line in quote["lineItems"]
                if line["kind"] == "charge"
            ),
            start=Decimal("0"),
        )
        assert charge_total == Decimal(quote["total"])


def test_unknown_material_returns_field_specific_error() -> None:
    response = client.post(
        "/api/quote",
        json={**QUOTE_REQUEST, "material": "titanium"},
    )

    assert response.status_code == 422
    assert response.json()["detail"]["field"] == "material"


def test_excess_dimension_returns_axis_field_error() -> None:
    response = client.post(
        "/api/quote",
        json={**QUOTE_REQUEST, "dimensions_mm": [401, 400, 150]},
    )

    assert response.status_code == 422
    assert response.json()["detail"]["field"] == "dimensions_mm.length"


def test_non_integer_quantity_is_rejected_by_request_schema() -> None:
    response = client.post(
        "/api/quote",
        json={**QUOTE_REQUEST, "quantity": 2.5},
    )

    assert response.status_code == 422
