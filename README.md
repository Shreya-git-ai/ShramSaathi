# ShramSaathi

ShramSaathi connects daily-wage workers with local employers. The React/Vite frontend uses a FastAPI API and PostgreSQL as the source of truth for accounts, profiles, jobs, applications, hiring requests, ratings, and complaints. Matching scores use skills (35%), distance (25%), wage (15%), availability (15%), and ratings (10%).

## Local development on Windows

Use Python 3.11 or 3.12 and Node.js 20.19+ or 22.12+. The backend does not load `.env` files automatically; set the environment variables in the same PowerShell session where Alembic, seed, or Uvicorn runs.

Start PostgreSQL from the repository root:

```powershell
docker compose up -d postgres
```

Create the Python environment and install backend dependencies:

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
$env:DATABASE_URL='postgresql+psycopg://postgres:postgres@localhost:5432/shramsaathi'
$env:JWT_SECRET_KEY='replace-with-a-random-secret-of-at-least-32-characters'
$env:COOKIE_SECURE='false'
$env:FRONTEND_ORIGINS='http://localhost:5173,http://localhost:8443'
$env:APP_ENV='development'
alembic -c alembic.ini upgrade head
python seed.py
uvicorn app.main:app --reload --port 8000
```

In a second terminal from the repository root:

```powershell
Copy-Item .env.example .env.local
npm ci
npm run dev
```

Open the URL printed by Vite (the Figma workspace config defaults to port 8443). The API docs are at <http://localhost:8000/docs>. `.env.local` sets `VITE_API_URL`; the browser uses HttpOnly access and refresh cookies and does not store credentials in local storage.

## Demo accounts

Run `backend/seed.py` only after migrations with `APP_ENV=development`. It is safe to rerun locally and uses `DemoPass123!` for these accounts:

- Admin: `admin@demo.local`
- Workers: `ravi@demo.local`, `sita@demo.local`, `arjun@demo.local`
- Employers: `shree@demo.local`, `meera@demo.local`

Change demo passwords before using a shared environment.

## Verification

Backend tests use an in-memory SQLite database and do not need Docker or PostgreSQL. After installing `backend/requirements.txt`, run from `backend`:

```powershell
python -m pytest -q
```

The tests cover cookie authentication, refresh rotation and logout revocation, worker/employer/admin access rules, application and direct-hire journeys, job lifecycle transitions, capacity, ratings, complaints, and verification. PostgreSQL migrations still need to be applied to a live PostgreSQL instance to verify that database engine path.

Run frontend checks from the repository root:

```powershell
npx tsc --noEmit
npm run build
```

The browser-based Playwright suite has not been added or run in the current restricted environment. To enable browser testing, install `@playwright/test`, install Chromium with `npx playwright install chromium`, then add and run the browser journey suite against the running API and frontend.

## Main API areas

- `/api/auth`: registration, login, logout, refresh, current account
- `/api/workers` and `/api/employers`: role-protected profiles and worker matching
- `/api/jobs`, `/api/applications`, `/api/hiring-requests`: job and hiring lifecycle
- `/api/ratings` and `/api/complaints`: trust and safety actions
- `/api/admin`: statistics, user verification, complaint moderation
