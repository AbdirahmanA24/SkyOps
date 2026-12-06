# SkyOps

SkyOps simulates airline operations and flight disruptions. Its dashboard, flight and fleet schedules, and disruption reporting use persistent PostgreSQL data. The engine calculates same-aircraft cascading delays, flags planned and adjusted scheduling conflicts, and preserves original times when an operator adjusts a schedule.

Select **Try Demo** on the homepage or sign-in page to explore the same console with an isolated sample fleet. Guests can report, edit, and resolve disruptions, inspect rotation conflicts and downstream delays, and adjust or restore flight times. Flight and aircraft inventory changes are available in the operator console.

## Architecture

Next.js App Router, React, TypeScript, and Tailwind CSS power the frontend. The browser signs in through Supabase Auth and calls FastAPI with a bearer token. FastAPI verifies the token and requires the `skyops_operator` grant before reading or changing operations data. SQLAlchemy and Psycopg access the private `skyops` PostgreSQL schema, and Alembic manages migrations. Two Vercel projects host Next.js and native FastAPI Functions with Fluid Compute. Docker supports local development and migration tooling. GitHub Actions runs isolated CI.

## Local setup

Use Python 3.13 and Node.js 24. From the project root in PowerShell, create the virtual environment if needed and start FastAPI:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
# Create .env from .env.example if you do not already have one.
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

Set `DATABASE_URL`, `SUPABASE_URL`, and `SUPABASE_PUBLISHABLE_KEY` in the backend environment before running migrations. In a second terminal, from the project root:

```powershell
cd frontend
# Create .env.local from .env.example if you do not already have one.
npm ci
npm run dev
```

Set the matching Supabase URL and publishable key in the frontend. Set NEXT_PUBLIC_API_URL to http://127.0.0.1:8000 for local development. Open the [public landing page](http://localhost:3000/) to view the sample scenario, or [sign in](http://localhost:3000/login) with a confirmed Supabase operator account to access the [operations console](http://localhost:3000/ops). The API exposes [health](http://127.0.0.1:8000/health) and [Swagger](http://127.0.0.1:8000/docs). [Operator setup instructions](backend/README.md)

To run only the guest demo, generate a key with `python -c "import secrets; print(secrets.token_urlsafe(32))"`, put it in `backend/.env` as `DEMO_SIGNING_KEY`, and restart FastAPI. On the frontend, set `NEXT_PUBLIC_API_URL` and open [Guest Demo](http://localhost:3000/demo). The guest workflow can run without database migrations, database credentials, or Supabase Auth configuration.

For local Docker development, run these from the project root. This passes the backend environment at runtime and binds the API port to loopback.

```powershell
docker build -t skyops-api ./backend
docker run --rm --env-file backend/.env -p 127.0.0.1:8000:8000 skyops-api
```

## Tests and CI

From `backend/`, run `python -m pytest -q -W error` with the development requirements installed. From `frontend/`, run `npm run lint -- --max-warnings 0`, `npm test`, and `npm run build`.

From `backend/`, run `ruff check .` when Ruff is installed. The guest API tests cover session isolation, tampering, expiration, propagation, schedule changes, reset, resource limits, and denial of guest tokens on operator routes.

For the PostgreSQL tests, create a disposable database. The integration suite reads an explicit `TEST_DATABASE_URL` and rolls back test writes.

```powershell
docker run --rm -d --name skyops-test-db -p 127.0.0.1:55432:5432 -e POSTGRES_USER=skyops_ci -e POSTGRES_PASSWORD=skyops_ci -e POSTGRES_DB=skyops_ci postgres:17-alpine
docker exec skyops-test-db pg_isready -h 127.0.0.1 -U skyops_ci -d skyops_ci
# After PostgreSQL reports that it accepts connections, run from backend/.
$env:TEST_DATABASE_URL = 'postgresql://skyops_ci:skyops_ci@127.0.0.1:55432/skyops_ci'
$env:DATABASE_URL = $env:TEST_DATABASE_URL
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m pytest -q -W error
docker stop skyops-test-db
Remove-Item Env:TEST_DATABASE_URL,Env:DATABASE_URL
```

GitHub Actions runs independently on pushes and pull requests. Its PostgreSQL service is recreated per job, and the workflow uses no production credentials. It applies and checks migrations, tests the backend, builds the container, lints the frontend, and builds Next.js. Deployment is manual.

## Deploy two Vercel Hobby projects

Use two projects under the same personal Hobby account. Hobby is for personal, non-commercial use and is subject to usage limits. For Git-based deployment from a private repository, use a supported personal GitHub repository. Vercel restricts private organization repositories on Hobby and enforces commit-author eligibility. [Hobby plan](https://vercel.com/docs/plans/hobby) · [Git deployment rules](https://vercel.com/docs/git)

### 1. Prepare Supabase and choose project names

1. Keep the existing Supabase project and approved operator account. Confirm the `skyops` schema stays outside exposed Data API schemas. This release adds no migration. For a new database later, run Alembic separately in a local shell with `SKYOPS_ENV=development` and a direct or session-pooler `DATABASE_URL` that specifies `sslmode=verify-full` and a local CA file. Apply migrations before exposing the API. [Supabase connection modes and SSL](https://supabase.com/docs/guides/database/connecting-to-postgres)
2. In the Supabase dashboard, select **Connect → Transaction pooler** and copy the PostgreSQL URI for port **6543**. URL-encode any special characters in the password. Under **Database → Settings → SSL Configuration**, download the project CA certificate and open it as text. Copy the complete PEM, including its BEGIN and END lines. The API verifies the certificate chain and hostname with `verify-full`. It writes the public CA to a temporary file only during each new connection handshake. [Supabase TLS instructions](https://supabase.com/docs/guides/platform/ssl-enforcement)
3. Choose distinct project names, for example `skyops-api` and `skyops-web`. Use stable production project domains. Confirm the exact domain each project receives after creation.

### 2. Deploy the FastAPI project first

1. After the release commits are available on the Git remote, choose **Add New → Project** in Vercel and import SkyOps. Set **Root Directory** to `backend` and **Framework Preset** to FastAPI. Leave install, build, and output overrides off. Vercel detects `app/main.py`, installs `requirements.txt`, and selects Python 3.13 from `.python-version`. The app runs as a native FastAPI Function. [FastAPI on Vercel](https://vercel.com/docs/frameworks/backend/fastapi) · [Python runtime](https://vercel.com/docs/functions/runtimes/python)
2. In **Settings → Functions**, confirm Fluid Compute is on. Choose a single function region close to Supabase if available. The repository sets a 30-second function limit. In **Settings → Environment Variables**, add these to **Production** only.

   | Variable | Value or purpose |
   | --- | --- |
   | `SKYOPS_ENV` | `production`, enables the strict hosted database and CORS settings even if Vercel system variables are disabled |
   | `DATABASE_URL` | Supabase transaction-pooler PostgreSQL URI on port 6543. Keep it sensitive. |
   | `SUPABASE_DB_CA_PEM` | Full PEM text of the public Supabase database CA downloaded above |
   | `SUPABASE_URL` | HTTPS Supabase project URL used for Auth |
   | `SUPABASE_PUBLISHABLE_KEY` | Publishable key for that project |
   | `FRONTEND_ORIGIN` | Exact planned production web origin, such as `https://skyops-web.vercel.app`, without a path |
   | `DEMO_SIGNING_KEY` | Backend-only key generated with `secrets.token_urlsafe(32)`. Use a different value for each environment. An unset key disables the guest API. |

3. Before deploying with the signing key, open the API project's **Firewall → Configure → New Rule**. Match **Request Path** starting with `/demo/` (or use the regex `^/demo/`). Set **Rate Limit** to **Fixed Window**, **60 seconds**, **60 requests**, counting by **IP**, with the **429 Too Many Requests** action. Save, review, and publish. Hobby includes one rate-limit rule per project. If that rule is already in use, extend its conditions to cover the demo within the existing limit or leave `DEMO_SIGNING_KEY` unset until equivalent edge protection is configured. [Vercel WAF rate limiting](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting)
4. Deploy. Open `https://<api-project-domain>/health` from a signed-out browser and confirm it returns `{"status":"ok"}`. `GET /flights` without a token must return 401. If Vercel presents its own sign-in screen on the stable production API domain, adjust **Settings → Deployment Protection** so that domain is reachable by the browser and by CORS preflights. SkyOps still verifies Supabase tokens and operator grants on operations routes. [Deployment Protection](https://vercel.com/docs/deployment-protection)

### 3. Deploy the Next.js project

1. Import the same repository as a new Vercel project. Set **Root Directory** to `frontend`, **Framework Preset** to Next.js, and **Node.js Version** to 24.x. Use `npm ci` for installation, `npm run build` for the build, and the default output directory. [Vercel monorepos](https://vercel.com/docs/monorepos)
2. Set these variables in **Production** before building. Next.js embeds them in the browser bundle at build time, so redeploy if a value changes.

   | Variable | Value or purpose |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Same HTTPS Supabase project URL used by the backend |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key for browser sign-in |
   | `NEXT_PUBLIC_API_URL` | Stable HTTPS production origin of the FastAPI project |

3. Deploy and verify the web project's stable production domain. If it differs from the backend's `FRONTEND_ORIGIN`, update that variable and redeploy the API. Preview URLs use separate origins and need their own authorized backend configuration if you want connected previews. Keep production database credentials out of Preview and all frontend environments.
4. Sign in as an approved operator and load Operations Overview, Flights, Aircraft, and Disruptions. This tests the real token, CORS, and database path without changing records. Verify writes in a separate test environment.
5. In a fresh private window, select **Try Demo**. Open the seeded weather report, view its impact, adjust a flight, reset, and exit. In a second private browser context, confirm the demo still starts with the seed scenario. Verify that the firewall rule is active on the backend project.

### Guest session isolation

The homepage rotation preview uses `GET /demo/preview?delay=60` and the same Python engine as the console. It runs a fixed five-flight scenario without reading or creating a guest token, using browser storage, or accessing PostgreSQL. The existing backend demo key, CORS configuration, and `/demo/` firewall rule cover this route. Deploy the backend before the frontend and confirm that route returns five simulated flights. No new environment variables or migrations are needed.

`POST /demo/session` creates a one-hour simulation or starts a fresh scenario when the guest resets. The browser keeps a signed snapshot of its edits in tab-scoped `sessionStorage`. `GET /demo/session` resumes it, and `POST /demo/actions` validates the signed token, applies one change, and returns a replacement snapshot. The API uses the same Python propagation and conflict functions as the operator console. Guest requests use no database session, guest account, or persistent server memory. Operator endpoints reject guest tokens and continue to require Supabase Auth and the operator grant.

The simulation limits each snapshot to six flights, three aircraft, twelve reports, and delays of at most six hours. An action body is limited to 2 KiB and a token to 8 KiB. Responses are marked `no-store`. Reset and Exit remove the active snapshot from the browser workflow. A copied token can reopen its own earlier simulated state until its absolute expiration, and rotating the signing key invalidates all demo tokens for that environment. Any distributed abuse that reaches the edge can still consume Hobby quota.

### Runtime behavior and limits

The warm Python instance reuses at most two pooled client connections with no overflow and a three-second checkout timeout. Each request closes its database session. Psycopg automatic prepared statements are disabled. The disruption engine uses transaction-scoped locks and writes each rotation with one update to avoid pipelined statements through the transaction pooler. No migration or seed runs during function startup. The frontend waits up to 35 seconds for an API response, preserves API errors, and tells operators to check whether a failed write was saved before retrying.

Deploy near Supabase and monitor Vercel usage and Supabase pool limits. Each warm instance has its own connection pool, so scaling can raise total connections. Hosted builds, public routing, quota behavior, and a real operator session must be verified after deployment.
