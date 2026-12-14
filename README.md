# ShramSaathi

**A local-first job marketplace prototype connecting workers with employers.**

ShramSaathi is a web application designed to simplify job discovery and hiring through a structured platform where employers can post opportunities and workers can apply, track applications, and complete job engagements.

The project focuses on the core hiring lifecycle, from authentication and job posting to application management, completion, and ratings.

## Features

### Authentication
- User registration and login.
- JWT-based authentication.
- Session restoration and logout.
- Password hashing and protected routes.

### Job Management
- Employers can create and manage job listings.
- Workers can browse available opportunities.
- Job updates and lifecycle status management.

### Applications and Hiring
- Workers can apply for jobs.
- Employers can review applications.
- Application acceptance and job assignment workflows.

### Job Completion and Trust
- Job completion workflow.
- User ratings after completed engagements.
- Pairwise rating records to support trust and accountability.

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite |
| Backend | Python, FastAPI |
| Database | SQLite |
| ORM | SQLAlchemy |
| Migrations | Alembic |
| Authentication | JWT, password hashing |
| API Communication | REST APIs |
| Testing | Pytest, HTTPX |

## Project Structure

```text
ShramSaathi/
│
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── database.py
│   │   ├── auth.py
│   │   ├── models.py
│   │   └── schemas.py
│   │
│   ├── migrations/
│   │   └── versions/
│   │
│   ├── tests/
│   ├── requirements.txt
│   ├── alembic.ini
│   └── shramsaathi.db
│
├── src/
│   └── lib/
│       ├── api.ts
│       └── http.ts
│
├── vite.config.ts
├── package.json
├── .env.example
├── .gitignore
└── README.md
```

## Getting Started

### Prerequisites

- Python 3.12+
- Node.js and npm
- Git

### 1. Clone the repository

```bash
git clone https://github.com/Shreya-git-ai/ShramSaathi.git
cd ShramSaathi
```

### 2. Backend setup

Open a terminal in the project root:

```powershell
cd backend

python -m venv .venv

.\.venv\Scripts\Activate.ps1

python -m pip install -r requirements.txt
```

Start the backend:

```powershell
$env:APP_ENV = "development"

python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Backend API:

`http://127.0.0.1:8000`

Interactive API documentation:

`http://127.0.0.1:8000/docs`

### 3. Frontend setup

Open a second terminal in the project root:

```powershell
npm install

npm run dev -- --host 127.0.0.1 --port 8443
```

Open the application:

`http://localhost:8443`

The Vite development server proxies `/api` requests to the backend running on port `8000`.

## Database

ShramSaathi uses SQLite for local development.

- Database file: `backend/shramsaathi.db`
- No separate database server or PostgreSQL credentials are required.
- Database tables are initialized by the application.
- Alembic migrations are maintained for schema changes.

The database file is generated locally and should not be committed to Git.

## Running Tests

From the project root:

```powershell
python -m pytest backend\tests -v
```

To check the frontend TypeScript project:

```powershell
npx tsc --noEmit
```

To build the frontend:

```powershell
npm run build
```

## Core Workflow

1. A user registers and logs into the application.
2. An employer creates a job listing.
3. A worker discovers and applies for an opportunity.
4. The employer reviews and accepts an application.
5. The job progresses through its lifecycle.
6. The engagement is marked complete.
7. Users can submit ratings for completed engagements.

## Local Development Notes

- Run the backend and frontend in separate terminals.
- Keep both development servers running while using the application.
- The default local database is SQLite.
- Local development configuration is provided through application defaults and `.env.example`.
- Do not commit actual secrets, credentials, virtual environments, or local database files.
- Existing PostgreSQL data is not automatically migrated into SQLite.

## Current Status

**Local prototype — functional and tested.**

The current implementation has been verified for:

- Backend startup and SQLite initialization.
- User registration and authentication.
- Job creation and application.
- Application acceptance.
- Job completion and ratings.
- Session restoration and logout.
- Data persistence after backend restart.

Backend tests, TypeScript checks, and frontend production build have been run successfully.

---

## Future Improvements

- More comprehensive worker and employer profile management.
- Improved job discovery and matching.
- Enhanced application tracking.
- Stronger validation and error handling.
- Additional automated integration and end-to-end tests.

---

## Repository

[GitHub — ShramSaathi](https://github.com/Shreya-git-ai/ShramSaathi)

