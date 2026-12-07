# Backend Setup

FastAPI backend for Instant CNC Quote. This guide contains Python requirements,
installation, run, test, and build-check steps on Windows.

## Requirements

- Python **3.12.8**
- Optional: GNU Make **4.4.1** for Makefile shortcuts

Check the Python version in PowerShell:

```powershell
python --version
```

## Install

Run from the repository root:

```powershell
python -m venv backend\.venv
.\backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
```

Activation is optional; the commands below use the virtual environment's
Python directly. The editable pricing catalogue is
[`app/data/catalogue.json`](app/data/catalogue.json).

## Start the API

Run from the repository root:

```powershell
.\backend\.venv\Scripts\python.exe -m uvicorn --app-dir backend app.main:app --reload
```

Keep the terminal open. The API listens at `http://localhost:8000`.

- Health check: `http://localhost:8000/health`
- Interactive API docs: `http://localhost:8000/docs`
- Frontend catalogue: `http://localhost:8000/api/catalogue`

Start the Angular frontend in a separate terminal to use the complete quote
flow. See [frontend/README.md](../frontend/README.md).

## Tests, lint, and build check

Run from the repository root:

```powershell
.\backend\.venv\Scripts\python.exe -m pytest -q backend
.\backend\.venv\Scripts\python.exe -m ruff check backend
.\backend\.venv\Scripts\python.exe -m compileall -q backend\app
```

FastAPI is an interpreted Python app; `compileall` checks syntax rather than
creating a binary.

## Makefile shortcuts

If GNU Make is installed and available on `PATH`, run from the repository root:

```powershell
make api
make test-api
make build-api
```

`make install` installs the backend and frontend dependencies. Activate the
virtual environment before using Make so its `python` command is selected.
