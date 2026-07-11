# CardFlow Machine Platform

CardFlow is the hardware-ready operator platform for the automated trading-card identification, inventory, sorting, and retrieval machine.

The first milestone provides:

- Dynamic game profiles for Magic: The Gathering, Pokémon TCG, and Yu-Gi-Oh!.
- Five configurable sensor-driven loading cells with no manual card counts.
- Twenty programmable output/storage cells.
- Game-balanced alphabetical profiles that distribute A-Z across all twenty physical outputs.
- Price, rarity, and game-specific sorting presets.
- A deterministic rule engine and a safe hardware-controller boundary for the Cartesian gantry.
- A MySQL 8 production schema for catalog, physical inventory, jobs, movements, calibration, and audit events.

MTG is the first recognition target. The software no longer presents simulated machine operation. Until the real controller protocol is configured, the API reports the machine as disconnected and prevents sorting jobs from starting.

## Project structure

```text
backend/
  app/                 FastAPI API, game profiles, rule engine, and hardware boundary
  scripts/             Catalog analysis and maintenance utilities
  database/schema.sql  MySQL production schema
  tests/               Rule-engine and API tests
frontend/
  src/                 React operator console
PROJECT_PLAN.md         Approved project and machine-integration plan
```

## Local development

### Backend

```powershell
cd backend
..\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

### Frontend

```powershell
cd frontend
pnpm dev
```

Open `http://127.0.0.1:5173`. The frontend proxies `/api` and `/ws` traffic to the backend on port 8000.

The interface will show **Controller setup required** until a real machine adapter is configured. To implement that adapter, document the controller model, communication transport, command/response protocol, sensor messages, homing sequence, motion units, and safety-state signals.

## Tests

```powershell
cd backend
..\.venv\Scripts\python.exe -m pytest tests
cd ..\frontend
pnpm test
```

## Production database

Create a MySQL 8 database and apply [backend/database/schema.sql](backend/database/schema.sql). Database repositories and the physical controller adapter are the next integration slice.
