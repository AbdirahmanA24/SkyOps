# SkyOps V1

SkyOps is an airline operations and disruption simulator. A late departure can affect multiple flights when they share an aircraft. SkyOps shows how the delay reaches later legs, how much scheduled ground time can absorb, and where the rotation can recover.

All routes, aircraft, schedules, delays, and screenshots use simulated aviation data. The application has no live airline feed and does not make operational decisions.

[Live SkyOps site](https://sky-ops-six.vercel.app/) · [API health](https://skyops-api.vercel.app/health) · [V1 deployment and verification](docs/deployment.md)

The screenshots below show the V1 release running locally. The public site may show an earlier deployment until V1 is published.

## Capabilities

- **Delay explorer** with a five-leg aircraft rotation and an adjustable 0–120 minute initial delay. The homepage compares scheduled and projected times, explains required turnaround and buffer absorption, and identifies recovery.
- **Operations console** with schedule and aircraft management, disruption reporting and resolution, manual schedule adjustments, and planned and projected conflict checks.
- **Guest simulation** with an isolated fictional fleet, editable disruptions and schedule overrides, and one-click reset. An account is required for persistent operator records.

## Screenshots

![SkyOps landing page with an aircraft above snowy mountains](docs/screenshots/homepage.webp)

| Delay engine preview | Guest operations console |
| --- | --- |
| ![Timeline showing scheduled and projected times across a simulated aircraft rotation](docs/screenshots/delay-preview.webp) | ![Guest console showing the overview, recent flights, and active disruptions](docs/screenshots/guest-console.webp) |

![Disruption console displaying downstream flights for a simulated incident](docs/screenshots/disruption.webp)

## Architecture

```mermaid
flowchart LR
    Browser["Browser"]
    Web["Next.js frontend · Vercel"]
    Auth["Supabase Auth"]
    API["FastAPI · Vercel"]
    Engine["Python disruption engine"]
    Demo["Simulated fixture and signed guest state"]
    DB[("Private PostgreSQL schema · Supabase")]

    Browser -->|loads pages| Web
    Browser -->|operator sign-in| Auth
    Browser -->|preview, guest and operator requests| API
    API -->|checks operator credentials and grant| Auth
    API -->|operator records only| DB
    API --> Engine
    API -->|guest and preview only| Demo
```

| Layer | Stack |
| --- | --- |
| Frontend | Next.js App Router, React, TypeScript, Tailwind CSS |
| API and engine | Python 3.13, FastAPI, Pydantic |
| Operator data | Supabase Auth, PostgreSQL, SQLAlchemy, Psycopg, Alembic |
| Build and delivery | Node.js 24, Docker, GitHub Actions, Vercel |

## How a delay propagates

The engine groups flights by aircraft and processes them in planned departure order. It uses a manual schedule adjustment as the plan when one exists. For each operating flight, it compares the planned departure plus its direct delay with the previous aircraft arrival plus minimum turnaround. The later time becomes the projected departure. The planned flight duration is preserved.

A scheduled ground gap longer than minimum turnaround leaves a buffer. A late arrival consumes that buffer before it delays the next flight. In the homepage's 60-minute example, the successive departure delays are 60, 45, 20, 0, and 0 minutes. The first on-schedule departure after a delayed leg is the recovery point. Cumulative departure delay sums the per-flight departure delays. Absorbed delay measures the original delay removed between legs.

Cancelled flights do not occupy the rotation. Completed flights retain their planned times. The operator API also checks planned and projected rotations for overlaps or insufficient turnaround. To attribute downstream impact to a specific report, it compares the projection with a second run that omits that report.

## Guest sessions and operator security

The public preview runs a fixed scenario through the Python engine without creating a session. **Launch Full Simulation** starts a one-hour signed guest session with the preview's rotation and selected delay. The regular **Try Demo** entry uses the standard guest scenario unless a session already exists in that tab. The tab stores the signed state across navigation and reloads. Reset restores the scenario and delay the session started with, and exit clears the tab's copy. Guest requests have no PostgreSQL path. A copied token can replay its own snapshot until expiration.

Operator requests require a valid Supabase access token and an administrator-managed operator grant. The API checks both before accessing PostgreSQL. The operator schema is private, and the application uses an allowlist for browser origins. The demo signing key, database credentials, and certificate configuration belong in the backend environment.

## Run locally

Use Python 3.13 and Node.js 24. In one terminal, from the repository root:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
if (!(Test-Path .env)) { Copy-Item .env.example .env }
.\.venv\Scripts\python.exe -c "import secrets; print(secrets.token_urlsafe(32))"
# Put the generated value in backend/.env as DEMO_SIGNING_KEY.
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

In another terminal:

```powershell
cd frontend
if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000/). The preview and guest console need only the API URL and a demo signing key. If an environment file already exists, keep it and fill in missing settings. To run the authenticated console, follow the [operator setup](backend/README.md) and migrate a local or disposable PostgreSQL database.

## Tests and deployment

Run `python -m pytest -q -W error` and `ruff check .` from `backend/`. Set `TEST_DATABASE_URL` to a migrated disposable PostgreSQL database for the integration tests. Run `npm test`, `npm run lint -- --max-warnings 0`, and `npm run build` from `frontend/`.

GitHub Actions checks the backend against disposable PostgreSQL, builds the API image, and tests and builds the frontend. Production uses separate frontend and FastAPI Vercel projects and a Supabase project for operator identity and PostgreSQL. See the [deployment runbook](docs/deployment.md) for backend settings, CORS, firewall protection, and release verification.

## Limits and possible V2 work

- The engine models one aircraft rotation at a time. Crew connections, gate constraints, weather forecasts, and passenger itineraries are outside the model.
- The guest demo is temporary and uses a fixed fictional fleet. Guests can modify delays and schedule offsets but cannot create inventory records.
- Operator access uses an administrator-managed grant. Per-airline workspaces, richer roles, and audit trails are possible extensions.
- V2 could add configurable disruption scenarios, cross-aircraft recovery options, and more operational constraints. Hosted capacity depends on Vercel and Supabase plan limits.
