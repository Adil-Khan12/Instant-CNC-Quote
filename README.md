# Instant CNC Quote

## Overview

An instant CNC quote application with a FastAPI API and an Angular frontend.
The project is being built in milestones; this repository currently contains
the initial application scaffolding.

## Prerequisites

- Python 3.12.8
- Node.js 22.19.0 (Angular CLI 21.2.32 is the latest stable CLI compatible
  with this installed Node.js version)
- npm 11.6.2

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
be introduced in separate layers in later milestones.

Why: keeping the application entry point minimal makes it easy to boot and
test independently before adding quote behavior.

## Assumptions

- Angular CLI 21.2.32 is used because it is the latest stable CLI compatible
  with the available Node.js 22.19.0 runtime; Angular CLI 22 requires a newer
  Node.js patch release.

## Trade-offs

Not documented yet.

## With more time

Not documented yet.
