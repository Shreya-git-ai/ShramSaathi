# ShramSaathi

ShramSaathi connects daily-wage workers with local employers. The React/Vite frontend uses a FastAPI API and SQLite for accounts, profiles, jobs, applications, hiring requests, ratings, and complaints. Matching scores use skills (35%), distance (25%), wage (15%), availability (15%), and ratings (10%).

## Local development on Windows

Use Python 3.11 or 3.12 and Node.js 20.19+ or 22.12+.

In PowerShell, from the repository root, prepare and start the backend:

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
$env:APP_ENV='development'
alembic -c alembic.ini upgrade head
python seed.py
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

The default database is `backend/shramsaathi.db`. You can skip `alembic` and `seed.py` for a blank prototype: the API creates missing tables at startup. The database file is retained across restarts. Set `DATABASE_URL` only if you want to use another local SQLite file. Local development uses a built-in signing key and non-secure cookies; set a random `JWT_SECRET_KEY` and `COOKIE_SECURE=true` for a shared HTTPS environment.

In a second PowerShell terminal from the repository root, start the frontend:

```powershell
npm ci
npm run dev -- --host 127.0.0.1 --port 8443
```

Open <http://localhost:8443>. Vite proxies `/api` requests to `http://127.0.0.1:8000`, so the browser uses same-origin requests and the local HttpOnly access and refresh cookies. The API docs are at <http://127.0.0.1:8000/docs>.

## Demo accounts

Run `backend/seed.py` after the migration with `APP_ENV=development`. It is safe to rerun locally and uses `DemoPass123!` for these accounts:

- Admin: `admin@demo.local`
- Workers: `ravi@demo.local`, `sita@demo.local`, `arjun@demo.local`
- Employers: `shree@demo.local`, `meera@demo.local`

Change demo passwords before using a shared environment.

## Verification

Backend tests use in-memory SQLite and do not need Docker or PostgreSQL. From `backend`:

```powershell
python -m pytest -q
```

Run frontend checks from the repository root:

```powershell
npx tsc --noEmit
npm run build
```

The tests cover cookie authentication, refresh rotation and logout revocation, worker/employer/admin access rules, application and direct-hire journeys, job lifecycle transitions, capacity, ratings, complaints, and verification.

## Main API areas

- `/api/auth`: registration, login, logout, refresh, current account
- `/api/workers` and `/api/employers`: role-protected profiles and worker matching
- `/api/jobs`, `/api/applications`, `/api/hiring-requests`: job and hiring lifecycle
- `/api/ratings` and `/api/complaints`: trust and safety actions
- `/api/admin`: statistics, user verification, complaint moderation
