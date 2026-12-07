# Windows Setup and Run Guide

This guide covers installing dependencies, starting the FastAPI backend and
Angular frontend, checking the live quote flow, and running tests. Run commands
from the repository root unless a step says otherwise.

For component-specific installation and commands, see the
[backend guide](./backend/README.md) and [frontend guide](./frontend/README.md).

## 1. Prerequisites

- Python 3.12.8
- Node.js 22.22.3
- npm 11.6.2
- GNU Make 4.4.1 (optional, for shortcut commands)

Angular CLI 22.3.0 requires Node.js 22.22.3 or newer supported versions. Check
the active versions:

```powershell
python --version
node --version
npm --version
```

`node --version` should print `v22.22.3`. If `node` is not recognized or shows
an older version, install the [Node.js 22.22.3 Windows x64
installer](https://nodejs.org/dist/v22.22.3/node-v22.22.3-x64.msi). Keep
**Add to PATH** enabled, finish installation, then close and reopen PowerShell
or VS Code. If needed, update npm after Node is available:

```powershell
npm install --global npm@11.6.2
```

`nvm` is optional; the direct Node installer works without it.

## 2. Install project dependencies

Create a Python virtual environment and install the backend packages:

```powershell
python -m venv backend\.venv
.\backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
```

Install the frontend dependencies from the lockfile:

```powershell
npm --prefix frontend ci
```

The equivalent Makefile shortcut is `make install`. If using Make, activate the
Python virtual environment first:

```powershell
.\backend\.venv\Scripts\Activate.ps1
make install
```

## 3. Start the backend

Open a terminal at the repository root and run:

```powershell
.\backend\.venv\Scripts\python.exe -m uvicorn --app-dir backend app.main:app --reload
```

Keep this terminal open. The API listens at `http://localhost:8000`. Check it
from another terminal:

```powershell
curl.exe http://localhost:8000/health
```

Expected response:

```json
{"status":"ok"}
```

Makefile alternative: activate `backend\.venv`, then run `make api`.

## 4. Start the frontend

Open a second terminal at the repository root and run:

```powershell
npm --prefix frontend start
```

Open **http://localhost:4200** in your browser. The frontend development
server forwards `/api` requests to `http://localhost:8000`.

You can also start it from the `frontend` directory with:

```powershell
npm start
```

Makefile alternative: run `make web` from the repository root.

## 5. Try the end-to-end quote flow

With both servers running:

1. Select **Aluminium 6061**.
2. Enter length **50**, width **40**, height **20** mm, and quantity **25**.
3. Wait briefly for the live quote to update.
4. Confirm the Standard option shows **USD 338.00** total and **USD 13.52**
   per part.
5. Select Economy or Expedited to view its total and breakdown.
6. Change an input and confirm the quote recalculates. While the form is
   invalid or the new request is loading, the old price should not appear as
   current.

To check the catalogue through Angular's proxy, open
`http://localhost:4200/api/catalogue` or run:

```powershell
curl.exe http://localhost:8000/api/catalogue
```

If the browser or Angular terminal reports a proxy connection error, make
sure the backend terminal is still running and `/health` responds.

## 6. Run tests and builds

Run all tests and builds from the repository root:

```powershell
.\backend\.venv\Scripts\python.exe -m pytest -q backend
npm --prefix frontend test -- --watch=false
.\backend\.venv\Scripts\python.exe -m ruff check backend
.\backend\.venv\Scripts\python.exe -m compileall -q backend\app
npm --prefix frontend run build
```

Or, after activating `backend\.venv`, use the Makefile shortcuts:

```powershell
make test
make build
```

For focused Makefile targets, use `make test-api`, `make test-web`,
`make build-api`, or `make build-web`.

## Troubleshooting

- **Angular says Node is too old:** check `node --version`. Install Node.js
  22.22.3 and reopen the terminal; use the project-local npm script rather than
  a separately installed global Angular CLI.
- **`node` or `npm` is not recognized:** install Node.js with **Add to PATH**
  enabled, then reopen PowerShell or VS Code.
- **`Activate.ps1` does not exist:** create the virtual environment with
  `python -m venv backend\.venv`. Activation is optional; the commands above
  call `backend\.venv\Scripts\python.exe` directly.
- **`/api/catalogue` returns a proxy error:** start the backend in its own
  terminal and verify `http://localhost:8000/health`.
- **Port 8000 or 4200 is already in use:** stop the other process using that
  port, then restart the corresponding server.

See the [main README](./README.md) for the full API contract, pricing and
rounding rules, assumptions, and design trade-offs.
