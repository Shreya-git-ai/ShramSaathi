# ShramSaathi Build Status

Reviewed starting point: commit `f9d72d6` (`feat: complete phase 2 backend and frontend integration`), with a clean working tree. Changes from this completion pass are currently uncommitted.

## Prioritized task checklist

### P1 — Auth, access control, and lifecycle correctness

- [x] Share one cookie-aware frontend API client and refresh expired access sessions once, including coalescing concurrent refresh attempts.
- [x] Lock refresh sessions during rotation and lock job/application/request rows around state transitions.
- [x] Restrict list endpoints by role; keep profile, application, matching, hiring, ratings, complaint, and admin actions scoped to the owning account.
- [x] Prevent duplicate applications, repeated decisions, hiring beyond capacity, unrelated access to completed jobs, and invalid persisted status values.
- [x] Permit hiring to continue while positions remain and allow re-application after an application was withdrawn or a hiring request declined.

### P2 — Worker, employer, and admin journeys

- [x] Keep worker profile, job feed, filters, matching score, applications, hiring decisions, work history, rating, and complaint data API-backed.
- [x] Add employer job editing, application decisions, direct requests, lifecycle actions, and post-completion ratings for each accepted worker.
- [x] Keep admin statistics, pending verification review, and complaint resolution API-backed with visible error states.
- [x] Replace the nonfunctional worker rating/report panel and worker skip action; remove frontend hard-coded worker ratings and fake distance values.
- [x] Add loading, empty, and error feedback to core network-backed screens and keep layouts responsive with overflow handling on wide data tables.

### P3 — Verification and environment-specific work

- [x] Add SQLite-backed pytest journey coverage for authentication roles, application hiring, direct hiring, state transitions, ratings, complaints, and admin actions.
- [x] Update Windows setup and verification instructions in `README.md`.
- [ ] Run backend pytest suite — blocked because the available virtual environment has no `pytest` module.
- [ ] Run PostgreSQL migrations and API tests — blocked because Docker and PostgreSQL executables/services are unavailable here.
- [ ] Add/run Playwright browser journeys — blocked because Playwright is not installed. An offline npm install was attempted from the local cache but failed with `ENOTCACHED`; no Playwright package was added to the lockfile.

## Implemented but not runtime-verified

- Authentication, refresh, logout, role authorization, and cookie behavior are implemented and covered by existing auth tests plus new API journey tests. Those tests have not run in this environment.
- Worker and employer matching, job editing, application and direct-hire flows, completion, ratings, and complaint reporting/resolution are API-backed. They have not been exercised against a running API/database or browser.
- Alembic revisions now extend through `0007_pairwise_ratings`; schema checks cover lifecycle values, pay/capacity bounds, and rating bounds. Migration execution has not been verified against PostgreSQL.
- Admin user verification shows pending worker and employer profiles. The app does not collect identity documents, so review is an administrative status action only.

## Checks actually run on this revision

- `npx tsc --noEmit` — passed.
- `npm run build` — passed; Vite still reports existing config-loader warnings for `__dirname` and a JSON import.
- Python AST parse of all 19 backend Python files — passed.
- `git diff --check` — passed on the current working tree.
- `python -m pytest backend/tests -q` — not run successfully: available venv reported `No module named pytest` (exit 1).
- Playwright, Alembic against PostgreSQL, and full HTTP/browser journeys — not run.

## Commands to finish in a configured environment

From the repository root, start PostgreSQL:

```powershell
docker compose up -d postgres
```

In `backend`, create the Python environment, install dependencies, configure the variables listed in `README.md`, then run:

```powershell
python -m pytest -q
alembic -c alembic.ini upgrade head
python seed.py
uvicorn app.main:app --reload --port 8000
```

In a second repository-root terminal, run:

```powershell
npm ci
npx tsc --noEmit
npm run build
npm install -D @playwright/test
npx playwright install chromium
```

The UI journey still needs a Playwright spec and must be run against the live API and frontend after those tools are available.
