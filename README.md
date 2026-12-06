# Instant CNC Quote

## Overview

An instant CNC quote application with a FastAPI API and an Angular frontend.
The project is being built in milestones; this repository currently contains
the initial application scaffolding.

## Prerequisites

- Python 3.12.8
- Node.js 22.22.3 or another Angular CLI-supported release (used to run
  Angular CLI 22.3.0)
- npm 11.6.2

The machine's globally installed Node.js was 22.19.0, so Node.js 22.22.3 was
used through a temporary Node package to generate and verify the frontend.

## Run API

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload
```

The health endpoint is available at `http://localhost:8000/health`.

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

The API starts with a small FastAPI app and a health route; business logic will
be introduced in separate layers in later milestones. The Angular app uses
standalone components, and its dev-server proxy keeps API requests on the
frontend origin.

Why: keeping the application entry point minimal makes it easy to boot and
test independently before adding quote behavior; the dev proxy avoids requiring
frontend CORS configuration during local development.

## Assumptions

- The frontend will run on Node.js 22.22.3 or a compatible newer Node.js
  release, as required by Angular CLI 22.3.0.

## Trade-offs

The API and frontend are separate processes with no persistence or
authentication, as required by the assignment. Python dependencies use bounded
version ranges; npm's lockfile records the installed frontend dependency tree.

## With more time

Implement the catalogue-driven quote flow, keep pricing and business validation
on the API, and add focused API, unit, and frontend tests for quote behavior.
