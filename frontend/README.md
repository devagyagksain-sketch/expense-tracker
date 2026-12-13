# LedgerFlow Frontend (Expense Tracker & Splitwise API)

React + TypeScript + Vite web interface for the FastAPI + PostgreSQL Expense Tracker backend.

## Setup

1. Install dependencies:
   ```bash
   cd frontend
   npm install
   ```
2. Configure environment variables:
   ```bash
   cp .env.example .env
   ```
   Update `VITE_API_BASE_URL` if your FastAPI backend runs on another host/port (defaults to `http://127.0.0.1:8000`).
3. Start the development server:
   ```bash
   npm run dev
   ```
4. Run type-check, tests, and production build:
   ```bash
   npm run lint
   npm test
   npm run build
   ```

## Environment Variables

| Variable | Description | Default |
| --- | --- | --- |
| `VITE_API_BASE_URL` | Base URL of the FastAPI server (no trailing slash needed) | `http://127.0.0.1:8000` |

## Architecture Overview

- `src/app/` — Router configuration (`App.tsx`, `AppRoutes`)
- `src/api/` — Typed `fetch` client (`client.ts`), OAuth2/auth (`auth.ts`), expenses & analytics (`expenses.ts`), recurring rules (`recurring.ts`), health (`health.ts`)
- `src/features/auth/` — `AuthContext` (in-memory JWT session + `401` handling), `LoginPage`, `RegisterPage`, `RouteGuards`
- `src/features/dashboard/` — Monthly spending metrics, budget progress, category & payment-method breakdowns with Bar/Table toggle (`BreakdownCard`), recent expenses
- `src/features/expenses/` — Filterable expense list, create/edit modal (`ExpenseFormModal`), delete confirmation dialog, CSV export
- `src/features/recurring/` — Create, list, and enable/pause recurring expense rules (days `1–28`)
- `src/features/budget/` — Monthly budget update form and current-month spending snapshot
- `src/features/groups/` — Honest "Coming soon" placeholder for future Splitwise features (zero fake API calls)
- `src/components/` — Accessible shared UI (`AppLayout`, `Button`, `Card`, `Modal`, `ConfirmDialog`, `FormField`, `AlertBanner`, `MonthYearSelector`, `StateBlocks`)
- `src/types/` — TypeScript interfaces matching FastAPI `schemas.py`
- `src/lib/` — Centralized `en-IN` / `INR` currency & date formatters (`formatters.ts`), client-side validation (`validation.ts`), Blob CSV downloader (`download.ts`)

## Session & Security Notes

- **In-memory JWTs**: Access tokens are stored strictly in memory (`AuthContext` / `client.ts`) and never written to `localStorage` or logged. Reloading the tab clears the session.
- **Persistent browser sessions (future backend work)**: To persist sessions across reloads safely, the backend would need to issue an `HttpOnly`, `SameSite=Lax`, `Secure` refresh/session cookie instead of returning a long-lived token for client storage.
- **INR display convention**: Amounts are formatted in INR (`en-IN`) via `src/lib/formatters.ts`. The backend stores numeric `Decimal` values without a currency field or conversion.

## Required Backend CORS Configuration

The current backend (`main.py`) does not configure `CORSMiddleware`. When running the frontend on `http://localhost:5173` against `http://127.0.0.1:8000`, add the following to `main.py` before deploying or testing cross-origin:

```python
from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)
```

## Known Backend Limitations

1. **No server-side pagination or sorting** on `GET /expenses/`. Large histories return the full filtered list at once.
2. **Recurring rules cannot be edited or deleted** (`PATCH /recurring/{id}` and `DELETE /recurring/{id}` do not exist yet; only `POST /`, `GET /`, and `PATCH /{id}/toggle` exist).
3. **Recurring sync only runs inside `GET /expenses/`**, not inside `GET /expenses/analytics/summary` (the Dashboard fetches `GET /expenses/` first so analytics stay current).
4. **Budget limit cannot be cleared to `null`** (`PATCH /auth/budget` enforces `monthly_limit > 0`).
5. **Groups & Splits (`splits.py`) not yet implemented** on the backend.
