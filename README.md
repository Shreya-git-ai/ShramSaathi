# ShramSaathi

**Local Job & Skill Matching Portal for Daily-Wage Workers**

> Work near you. Fair pay. Today.

ShramSaathi is a responsive web application that connects unskilled and semi-skilled daily-wage workers (masons, painters, carpenters, plumbers, electricians, helpers, loaders and drivers) with nearby short-term jobs. Workers declare their skills, location and availability using icons instead of résumés. Employers (contractors, households and small businesses) post jobs in a few taps, and a transparent matching algorithm ranks the best-suited workers and explains why.

*Project Problem No. 50, Community Project.*

---

## Why this project

Most daily-wage workers find work through contractors, personal contacts and word of mouth. Workers who miss out lose a day's income, and those who depend on one middleman often earn below the market rate. Mainstream job portals are built around résumés, permanent roles and text-heavy screens, so they don't serve this workforce.

ShramSaathi addresses the gaps found in our literature survey:

| Gap | How ShramSaathi responds |
|---|---|
| Portals focus on permanent jobs | Short-term, same-day and few-day job postings |
| Hard to enter skills in text | Icon-based skill selection (30–40 manual skills) |
| Weak location-based matching | Distance is a core factor in the match score |
| Language and accessibility barriers | Multi-language UI (English / Kannada / Hindi) and voice-help affordances |
| Not enough job postings | Quick post-job flow for employers |
| Lack of trust and wage transparency | Wages shown clearly, user verification, two-way ratings, complaint reporting |
| Opaque or biased matching | Weighted, explainable score with a "why recommended" breakdown |
| Little real-world testing | Pilot testing with workers and employers in Bengaluru |

## Features

**Worker module**
- Three-step profile setup: pick skills from icon tiles, set area and travel distance, set expected daily wage and availability
- Job feed sorted by match score, showing wage, distance, date, duration and employer rating
- Accept or reject jobs, view "why this job suits you"
- Rate employers after work, report problems

**Employer module**
- Post a job with skills, location, date, duration, wage and number of workers
- Ranked list of suitable workers with a match score and breakdown
- Shortlist workers and send requests; contact details stay masked until the worker accepts
- Track job status and rate workers after completion

**Admin module**
- Platform statistics and user verification queue
- Complaint handling
- Comparison of the weighted matching against distance-only and skill-only baselines

## Matching algorithm

When a job is posted, each worker is scored out of 100 using a weighted sum:

| Factor | Weight | How it is calculated |
|---|---|---|
| Skill match | 35% | Skill overlap, with partial credit for related skills |
| Distance | 25% | Based on distance between worker and job (haversine), relative to the worker's travel limit |
| Wage match | 15% | Full score if the offered wage meets the worker's expectation, reduced proportionally otherwise |
| Availability | 15% | Whether the worker is free on the job date |
| Rating | 10% | Employer ratings out of 5 |

The app shows each factor's contribution and a plain-language reason (for example, "has plastering skill, 1.2 km away, wage fits, free on Saturday") so workers and employers can see why someone is recommended.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React, TypeScript, Tailwind CSS, HTML/CSS/JavaScript |
| Backend (planned) | Python, Flask / FastAPI |
| Database (planned) | PostgreSQL |
| AI/ML | Python AI/ML libraries (related-skill identification) |
| Tools | VS Code, GitHub |

**Current status:** the frontend prototype runs on mock job data (stored in `src/data/` and the browser's localStorage), including a working matching function. Authentication now uses the FastAPI backend described below; account credentials and auth tokens are never stored in browser localStorage.

## Getting started

### Prerequisites
- Node.js 18 or later
- npm

### Run locally

```bash
git clone <your-repo-url>
cd shramsaathi
npm install
npm run dev
```

Then open the local URL shown in the terminal (usually `http://localhost:5173`). To view it on a phone, open the same URL from a device on the same network, or use your browser's device toolbar.

### Build for production

```bash
npm run build
npm run preview
```

## Project structure

```
shramsaathi/
├── src/
│   ├── components/     # Reusable UI (skill tiles, job cards, worker cards, score ring)
│   ├── pages/          # Worker, Employer and Admin screens
│   ├── data/           # Mock workers, employers and jobs
│   ├── lib/
│   │   ├── matching.ts # Weighted scoring and ranking
│   │   └── api.ts      # Data access layer (mock now, REST later)
│   ├── types.ts        # Worker, Employer, Job, Rating, Complaint
│   └── main.tsx
├── public/
├── package.json
└── README.md
```

The exact layout may differ slightly depending on how the project was generated.

## Authentication setup

Authentication is a FastAPI service in `backend/`, backed by PostgreSQL and SQLAlchemy. Start PostgreSQL and create a `shramsaathi` database. Then:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Set the backend environment values from the root `.env.example` (use a unique random `JWT_SECRET_KEY` of at least 32 characters; set `COOKIE_SECURE=true` behind HTTPS). Example local settings are `DATABASE_URL=postgresql+psycopg://postgres:postgres@localhost:5432/shramsaathi`, `COOKIE_SECURE=false`, `FRONTEND_ORIGINS=http://localhost:5173,http://localhost:8443`. Configure them in the shell or a private `backend/.env`; secrets are not committed and the service does not automatically load dotenv files.

```powershell
alembic -c alembic.ini upgrade head
uvicorn app.main:app --reload --port 8000
```

In the frontend, set `VITE_API_URL=http://localhost:8000` in `.env.local`, then run the normal Vite dev server. CORS origins must exactly match the frontend origin. For production use HTTPS, `COOKIE_SECURE=true`, and a suitable `COOKIE_SAMESITE` policy. The frontend sends cookies with `credentials: include`.

### Auth API

- `POST /api/auth/register` — creates user and role profile as one transaction; role is `worker` or `employer`.
- `POST /api/auth/login` — accepts email/password; returns user info and sets HttpOnly access and refresh cookies.
- `POST /api/auth/logout` — revokes the current refresh session and clears cookies.
- `POST /api/auth/refresh` — rotates one-time refresh tokens and issues a new access token.
- `GET /api/auth/me` — returns the authenticated user.
- `GET, PUT /api/workers/me` — worker profile, worker role required.
- `GET, PUT /api/employers/me` — employer profile, employer role required.

Interactive API documentation is available at `/docs` while the backend runs. Auth endpoints are rate-limited. Access tokens last 15 minutes; refresh sessions last 14 days by default.

### Migrations and tests

Apply schema changes with `alembic -c alembic.ini upgrade head`; inspect pending migration differences with `alembic -c alembic.ini revision --autogenerate -m "description"` and review generated files before applying. Run backend tests from `backend/` with `pytest`. Frontend production build: `npm run build` from the repository root.

The remaining job, matching, rating, complaint and admin demo data routes still use the existing mock implementation in `src/lib/api.ts`; only authentication and role-specific profile APIs are connected to the new backend.

## Trust, safety and data protection

- Secure login and user verification
- Two-way ratings and complaint reporting
- Wages visible on every job
- Contact details shared only after a worker accepts
- Access controls on personal information

## Evaluation plan

The matching algorithm will be compared with distance-only and skill-only baselines using:
- Matching accuracy
- Distance between workers and job locations
- Time taken to find suitable workers
- Job completion and user feedback from a pilot with workers and employers in selected areas of Bengaluru

## Alignment with SDG and Program Outcomes

- **SDG 8, Decent Work and Economic Growth:** supports livelihoods of daily-wage workers
- **PO6, Engineer and Society:** addresses a real-world employment problem
- **PO8, Ethics:** fair access to work, wage transparency and responsible handling of user data

## Roadmap

- Connect the Flask/FastAPI backend and PostgreSQL
- Voice input for profile setup
- More job categories and cities
- Installable PWA for easier access on phones



## License

Developed for academic purposes. Add a license here if you plan to open-source the project.
