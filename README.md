# ShramSaathi

Mobile-friendly local work matching for daily-wage workers. The React/Vite app uses a FastAPI API and PostgreSQL for accounts, profiles, jobs, applications, ratings, and complaints. Job and worker rankings use a transparent weighted score (skills 35%, distance 25%, wage 15%, availability 15%, ratings 10%).

## Local development (Windows PowerShell)

Use Python 3.11 or 3.12. The current system Python in the development workspace is not usable for the backend, so use a regular CPython install or a Python venv with the requirements installed.

1. Start PostgreSQL from the repository root:

   ```powershell
   docker compose up -d postgres
   ```

2. In `backend`, create and configure the backend environment:

   ```powershell
   py -3.12 -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   Copy-Item ..\.env.example .env
   ```

   Set the variables in `backend/.env` in your shell before starting Python (the application intentionally does not load dotenv files):

   ```powershell
   $env:DATABASE_URL='postgresql+psycopg://postgres:postgres@localhost:5432/shramsaathi'
   $env:JWT_SECRET_KEY='replace-with-a-random-secret-of-at-least-32-characters'
   $env:COOKIE_SECURE='false'
   $env:FRONTEND_ORIGINS='http://localhost:5173,http://localhost:8443'
   $env:APP_ENV='development'
   alembic -c alembic.ini upgrade head
   python seed.py
   uvicorn app.main:app --reload --port 8000
   ```

3. In another terminal, start the frontend:

   ```powershell
   cd ShramSaathi
   Copy-Item .env.example .env.local
   npm install
   npm run dev
   ```

   Open the URL printed by Vite (the Figma workspace config defaults to port 8443). API docs: <http://localhost:8000/docs>.

## Demo accounts

All seeded accounts use `DemoPass123!`:

- Admin: `admin@demo.local`
- Workers: `ravi@demo.local`, `sita@demo.local`, `arjun@demo.local`
- Employers: `shree@demo.local`, `meera@demo.local`

Run the seed script only for local development, after migrations. It refuses to run when `APP_ENV` is not `development` and is safe to rerun. Change demo passwords before using a shared environment.

## Schema and testing

Apply schema migrations with `alembic -c alembic.ini upgrade head` from `backend`. Run backend tests with `python -m pytest -q` from `backend`; build the production frontend with `npm run build` from the repository root. The current schema has user/role profiles, jobs, applications, ratings and complaints. Authenticated APIs are under `/api/auth`, `/api/workers`, `/api/employers`, `/api/jobs`, `/api/applications`, `/api/ratings`, `/api/complaints`, and `/api/admin`.

## Current implementation notes

Auth uses HttpOnly access/refresh cookies; credentials are not stored in localStorage. The current React experience connects login, worker profile persistence, job feed, job posting, matching and admin summary statistics to the API. Some legacy UI panels (including parts of rating, complaint, worker request and admin moderation flows) still need complete API wiring before this should be treated as a verified end-to-end prototype. Worker-to-employer application and employer review endpoints are available in the API, but the app still needs corresponding screens and complete lifecycle UX.
