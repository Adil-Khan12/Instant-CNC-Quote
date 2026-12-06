# Frontend Setup

Angular frontend for Instant CNC Quote. This guide contains the frontend's
version requirements, installation, run, test, and build steps on Windows.

## Requirements

- Node.js **22.22.3** (Angular CLI 22.3.0 requirement; pinned in `.nvmrc`)
- npm **11.6.2** (declared by `package.json`)
- FastAPI backend running at `http://localhost:8000` for catalogue and quote
  requests

Check Node and npm in PowerShell:

```powershell
node --version
npm --version
```

Node must print `v22.22.3`. If `node` is missing or the version is different,
install the [Node.js 22.22.3 Windows x64
installer](https://nodejs.org/dist/v22.22.3/node-v22.22.3-x64.msi), keep
**Add to PATH** enabled, and reopen PowerShell or VS Code. `nvm` is optional;
you do not need a global Angular CLI.

If needed, install the project's npm version after Node is available:

```powershell
npm install --global npm@11.6.2
```

## Install

Run from the repository root:

```powershell
npm --prefix frontend ci
```

Or change to this directory and run `npm ci`.

## Start the frontend

From the repository root:

```powershell
npm --prefix frontend start
```

Or, from the `frontend` directory:

```powershell
npm start
```

You can also start the development server with Angular CLI from this directory:

```powershell
npx ng serve
```

This uses the project-local Angular CLI. If you have a compatible global CLI
installed, `ng serve` works too; check `ng version` if you see a CLI or Node
version error. `npm start` is the simplest option because it always uses the
project's installed CLI. Run the backend in a separate terminal; its setup
instructions are in [backend/README.md](../backend/README.md).

The development server proxies `/api` requests to `http://localhost:8000`.
If the terminal reports `ECONNREFUSED` for `/api/catalogue`, start the backend
and check `http://localhost:8000/health`.

## End-to-end smoke test

1. Select Aluminium 6061.
2. Enter dimensions **50 × 40 × 20 mm** and quantity **25**.
3. Confirm Standard displays **USD 338.00** total and **USD 13.52** per part.
4. Select another lead time, then edit a dimension and confirm the estimate
   updates.

The main [setup guide](../SETUP.md) describes the two-terminal workflow.

## Tests and production build

From the repository root:

```powershell
npm --prefix frontend test -- --watch=false
npm --prefix frontend run build
```

Or from this directory:

```powershell
npm test -- --watch=false
npm run build
```

The tests use `HttpTestingController` and `fakeAsync`; they do not call a live
backend. The production build is written under `frontend\dist\frontend`.

## Makefile shortcuts

From the repository root, GNU Make can run:

```powershell
make web
make test-web
make build-web
```
