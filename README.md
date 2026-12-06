# Instant CNC Quote

## Overview

An instant CNC quote application with a FastAPI API and an Angular frontend.
The backend provides a catalogue-driven pricing core and a quote API; the
frontend quote flow is TBD in later milestones.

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
Submit `POST http://localhost:8000/api/quote` with `material`, three
`dimensions_mm` values in length/width/height order, and `quantity`. The
response includes each lead-time option; its `lineItems` carry a `kind` of
`charge` or `info`.

```json
{
  "material": "aluminium-6061",
  "dimensions_mm": [50, 40, 20],
  "quantity": 25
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
422 responses with field information and exposes the pricing line `kind`
directly. The Angular app uses standalone components, and its dev-server proxy
forwards `/api` requests to the backend.

Why: extending the rounded per-part price makes the quoted unit amount reconcile
directly with the parts subtotal; separate `info` and `charge` kinds make clear
which breakdown lines add to the total.

## Assumptions

- The frontend runs on the pinned Node.js 22.22.3 required by Angular CLI
  22.3.0.

## Trade-offs

The API and frontend are separate processes with no persistence or
authentication, as required by the assignment. Frontend quote interaction is
TBD in later milestones. Python dependencies use bounded version ranges; npm's
lockfile records the installed frontend dependency tree.

## With more time

TBD in later milestones.
