# Instant CNC Quote

## Overview

An instant CNC quote application with a FastAPI API and an Angular frontend.
The backend provides a catalogue-driven pricing core and a quote API. The
frontend loads catalogue options and displays a live estimate as valid inputs
change.

## Prerequisites

- Python 3.12.8
- Node.js 22.22.3 (pinned in `frontend/.nvmrc`; required by Angular CLI
  22.3.0)
- npm 11.6.2

The machine's globally installed Node.js was 22.19.0; Node.js 22.22.3 was used
through a temporary Node package to generate and verify the frontend.

## Run API

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload
```

The health endpoint is available at `http://localhost:8000/health`.

### Catalogue

```powershell
curl.exe http://localhost:8000/api/catalogue
```

Example response (material and process costs are intentionally omitted):

```json
{
  "materials": [
    {"code": "aluminium-6061", "name": "Aluminium 6061"},
    {"code": "stainless-304", "name": "Stainless Steel 304"},
    {"code": "brass-c360", "name": "Brass C360"},
    {"code": "pom", "name": "POM"}
  ],
  "maxSize": {"length": 400, "width": 400, "height": 150},
  "leadTimes": [
    {"code": "economy", "label": "Economy", "days": 10},
    {"code": "standard", "label": "Standard", "days": 5},
    {"code": "expedited", "label": "Expedited", "days": 2}
  ],
  "discountTiers": [
    {"minQuantity": 1, "maxQuantity": 9, "discountPercent": "0"},
    {"minQuantity": 10, "maxQuantity": 99, "discountPercent": "10"},
    {"minQuantity": 100, "maxQuantity": null, "discountPercent": "20"}
  ]
}
```

### Quote

```powershell
curl.exe --request POST http://localhost:8000/api/quotes `
  --header "Content-Type: application/json" `
  --data '{"material":"aluminium-6061","quantity":25,"dimensionsMm":{"length":50,"width":40,"height":20}}'
```

Quantity must be an integer from `1` through `100000`.

Example response for a request made on `2026-12-06`:

```json
{
  "currency": "USD",
  "quotes": [
    {
      "leadTime": {"code": "economy", "label": "Economy", "days": 10},
      "estimatedDelivery": "2026-12-16",
      "lines": [
        {"code": "volume", "label": "Volume", "amount": "40 cm³", "kind": "info"},
        {"code": "per_part_cost", "label": "Per-part cost", "amount": "12.80", "kind": "info"},
        {"code": "parts_subtotal", "label": "Parts subtotal", "amount": "320.00", "kind": "charge"},
        {"code": "quantity_discount", "label": "Quantity discount", "amount": "-32.00", "kind": "charge"},
        {"code": "setup_fee", "label": "Setup fee", "amount": "50.00", "kind": "charge"},
        {"code": "lead_time_adjustment", "label": "Lead time adjustment", "amount": "-33.80", "kind": "charge"}
      ],
      "total": "304.20",
      "unitPrice": "12.17"
    },
    {
      "leadTime": {"code": "standard", "label": "Standard", "days": 5},
      "estimatedDelivery": "2026-12-11",
      "lines": [
        {"code": "volume", "label": "Volume", "amount": "40 cm³", "kind": "info"},
        {"code": "per_part_cost", "label": "Per-part cost", "amount": "12.80", "kind": "info"},
        {"code": "parts_subtotal", "label": "Parts subtotal", "amount": "320.00", "kind": "charge"},
        {"code": "quantity_discount", "label": "Quantity discount", "amount": "-32.00", "kind": "charge"},
        {"code": "setup_fee", "label": "Setup fee", "amount": "50.00", "kind": "charge"},
        {"code": "lead_time_adjustment", "label": "Lead time adjustment", "amount": "0.00", "kind": "charge"}
      ],
      "total": "338.00",
      "unitPrice": "13.52"
    },
    {
      "leadTime": {"code": "expedited", "label": "Expedited", "days": 2},
      "estimatedDelivery": "2026-12-08",
      "lines": [
        {"code": "volume", "label": "Volume", "amount": "40 cm³", "kind": "info"},
        {"code": "per_part_cost", "label": "Per-part cost", "amount": "12.80", "kind": "info"},
        {"code": "parts_subtotal", "label": "Parts subtotal", "amount": "320.00", "kind": "charge"},
        {"code": "quantity_discount", "label": "Quantity discount", "amount": "-32.00", "kind": "charge"},
        {"code": "setup_fee", "label": "Setup fee", "amount": "50.00", "kind": "charge"},
        {"code": "lead_time_adjustment", "label": "Lead time adjustment", "amount": "169.00", "kind": "charge"}
      ],
      "total": "507.00",
      "unitPrice": "20.28"
    }
  ]
}
```

All monetary amounts are two-decimal strings. The volume is a descriptive
`kind: "info"` line; other informational lines are not additive, and
`kind: "charge"` lines sum to `total`.
Validation failures return HTTP 422 with field paths in the request's camelCase:

```json
{
  "error": {
    "code": "validation_error",
    "message": "Height must be at most 150 mm",
    "fields": [
      {
        "field": "dimensionsMm.height",
        "code": "exceeds_max",
        "message": "Height must be at most 150 mm"
      }
    ]
  }
}
```

## Run Frontend

```powershell
cd frontend
npm install
npm start
```

The Angular development server proxies `/api` requests to
`http://localhost:8000`.

## Tests

From the repository root, run the focused or complete test targets:

```powershell
make test-api
make test-web
make test
```

The frontend suite uses Angular's `HttpTestingController` and `fakeAsync` to
test requests and debounce timing deterministically, without network access.

The individual test commands are:

```powershell
cd backend
pytest
```

```powershell
cd frontend
npm test -- --watch=false
```

## Approach

The pricing service is pure Python: a typed loader reads prices and rules from
`backend/app/data/catalogue.json`, and pricing functions receive that catalogue
explicitly. Money uses `Decimal` and one `ROUND_HALF_UP` helper. Volume and
per-part cost are informational breakdown lines with `kind: "info"`; additive
charge lines use `kind: "charge"` and sum to the total without double-counting
those details. Per-part cost is rounded to cents before multiplying by quantity.
For aluminium 6061 at 33 x 21 x 17 mm and quantity 100, this gives 9.41 per
part, 941.00 parts subtotal, and 802.80 standard total. The lead-time
adjustment is the rounded final total minus the discounted base so displayed
charge lines reconcile exactly. The HTTP layer maps domain validation errors to
422 responses with field information. The API exposes catalogue options
without cost data and includes line `kind` in quote results. The Angular
standalone form loads its material options through a typed API service and
limits client validation to required, numeric, and positive inputs, plus an
integer quantity. Catalogue max size is displayed as a hint, not enforced in
the frontend.

Why: extending the rounded per-part price makes the quoted unit amount reconcile
directly with the parts subtotal, and line kinds clarify which values are
additive. Hiding prices during edits avoids presenting a stale amount as if it
matched the current inputs.

The Angular form requests a quote after valid changes settle for 300 ms.
`switchMap` cancels superseded requests. Prices are hidden immediately when a
field changes and remain hidden while recalculating or while the form is
invalid; only a successful response for the current form is displayed. The
selected lead time defaults to Standard and persists across repricing. The UI
renders API money strings directly and does not calculate prices. Mapped 422
field errors appear beside their controls; network, server, and unmapped
validation errors show a retry banner.

## Assumptions

- The frontend runs on the pinned Node.js 22.22.3 required by Angular CLI
  22.3.0.
- Quantity is capped at 100000 to keep quote calculation bounded while
  supporting large production orders.

## Trade-offs

The API and frontend are separate processes with no persistence or
authentication, as required by the assignment. Python dependencies use bounded
version ranges; npm's lockfile records the installed frontend dependency tree.

## With more time

TBD in later milestones.
