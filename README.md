# Instant CNC Quote

## Overview

An instant CNC quote application with a FastAPI API and an Angular frontend.
The backend provides a catalogue-driven pricing core and a quote API. The
frontend loads catalogue options and displays a live estimate as valid inputs
change.

## Prerequisites

- Python 3.12.8
- Node.js 22.22.3, pinned in `frontend/.nvmrc` and required by Angular CLI
  22.3.0
- npm 11.6.2, as specified by `frontend/package.json`
- GNU Make 4.4.1 (optional; only needed for the Makefile shortcuts)

On Windows with nvm-windows, install and activate the pinned Node version, then
install the required npm version:

```powershell
nvm install 22.22.3
nvm use 22.22.3
npm install --global npm@11.6.2
```

For step-by-step Windows setup, server startup, and end-to-end testing, see the
[setup guide](./SETUP.md).

## Install

Run these commands from the repository root. Activate the Python virtual
environment before using the Makefile shortcuts so its `python` command is
selected.

```powershell
python -m venv backend\.venv
.\backend\.venv\Scripts\Activate.ps1
python -m pip install -r backend\requirements.txt
npm --prefix frontend ci
```

The equivalent Makefile target is `make install`.

## Run

Start the backend and frontend in separate terminals from the repository root:

```powershell
python -m uvicorn --app-dir backend app.main:app --reload
```

```powershell
npm --prefix frontend start
```

Alternatively, run `make api` and `make web` in separate terminals. The API
health endpoint is `http://localhost:8000/health`; the Angular development
server proxies `/api` requests to the API.

## Build

FastAPI has no separate binary build step; compile the Python package to check
syntax. The Angular command creates the production bundle:

```powershell
python -m compileall -q backend\app
npm --prefix frontend run build
```

The equivalent Makefile shortcuts are `make build-api`, `make build-web`, and
`make build`.

## Tests

Run focused or combined tests from the repository root:

```powershell
python -m pytest -q backend
npm --prefix frontend test -- --watch=false
python -m ruff check backend
make test-api
make test-web
make test
```

The frontend suite uses Angular's `HttpTestingController` and `fakeAsync` to
test requests and debounce timing deterministically, without network access.

## API contract

The API listens on `http://localhost:8000`. `GET /health` returns
`{"status":"ok"}`. `GET /api/catalogue` returns frontend-selectable material
codes and names, maximum dimensions, lead times, and discount tiers; it does
not return any prices.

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

`POST /api/quotes` accepts a material code, integer quantity, and three
positive dimensions in millimetres. It returns one estimate per lead time.

```powershell
$body = '{"material":"aluminium-6061","quantity":25,"dimensionsMm":{"length":50,"width":40,"height":20}}'
$curlBody = $body.Replace('"', '\"')
curl.exe --request POST http://localhost:8000/api/quotes `
  --header "Content-Type: application/json" `
  --data-raw $curlBody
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

All monetary amounts are two-decimal strings. The volume and per-part price
are descriptive `kind: "info"` lines; they are not additive. All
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

## Approach

### Separation of concerns

The backend keeps HTTP wiring in `backend/app/api/`, Pydantic request/response
models in `backend/app/schemas/`, pricing rules in
`backend/app/services/`, domain errors in `backend/app/domain/`, and editable
catalogue values in `backend/app/data/catalogue.json`. The API returns
catalogue descriptions but does not expose costs.

The Angular API models and `QuoteApiService` live in
`frontend/src/app/core/`; the standalone quote form and its display components
live in `frontend/src/app/features/quote/`. The frontend owns only basic
required, numeric, positive, and integer checks. Business validation and all
pricing stay on the backend.

### Money and rounding

Money calculations use Python `Decimal` only. Monetary values are rounded to
two decimal places using `ROUND_HALF_UP`; the API serializes money as strings.
The per-part price is rounded before multiplying by quantity. For aluminium
6061 at 33 x 21 x 17 mm and quantity 100, that produces 9.41 per part, 941.00
parts subtotal, and an 802.80 standard total. This keeps the displayed per-part
price consistent with the extended subtotal, at the cost of a possible few
cents difference from carrying full precision through the multiplication.

The quantity discount applies to the parts subtotal, not setup. Lead-time
multipliers apply to the discounted base including setup. The separate lead
time adjustment is calculated so all `kind: "charge"` lines sum to the total;
`kind: "info"` lines are descriptive and are not added again.

### Live pricing

The Angular form waits 300 ms after valid changes before requesting a quote.
`switchMap` cancels superseded requests. Prices are hidden immediately when a
field changes and while recalculating or invalid; only a successful response
for current form values is displayed. Standard is selected by default and the
selection persists across repricing. The UI displays API money strings without
doing arithmetic. Mapped 422 errors appear beside their controls; server,
network, and unmapped validation errors show a retry banner.

## Assumptions

- Part volume is the axis-aligned bounding box, `length × width × height` in
  mm divided by 1000; part rotation is not considered.
- Dimensions are positive millimetres and each axis is checked independently
  against the machine maximum.
- Discounts apply only to per-part costs; the setup fee is not discounted.
- The lead-time multiplier is applied to the discounted parts subtotal plus
  setup fee.
- Delivery estimates use calendar days from the API server's current date.
- Quantity is an integer from 1 through 100000; the cap bounds work while
  supporting large orders.
- The frontend hides a previous price as soon as inputs change, and does not
  display a price for invalid inputs or while a new quote is loading.
- Standard lead time is initially selected; selection remains unchanged when
  new quote results arrive if that option is still available.
- The quote currency is USD. Catalogue prices and business rules are
  maintained in the JSON file, not frontend code.

## Trade-offs

This intentionally has no authentication, persistence, saved quote history,
internationalization, or multi-currency support. Python dependencies use
bounded version ranges rather than a fully locked Python environment; npm's
lockfile pins the frontend dependency tree. The API is an interpreted Python
application, so its build check is a syntax compilation rather than a packaged
binary.

## With more time

I would add CI that runs the documented install, test, and build commands on a
clean checkout; pin and audit the Python dependency environment; and extend
accessibility and browser-level integration testing. I would keep persistence,
authentication, localization, and additional currencies out of scope unless
the product requirements changed.
