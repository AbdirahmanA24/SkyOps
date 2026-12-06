# SkyOps

SkyOps simulates airline operations and flight disruptions. Its dashboard, flight and fleet schedules, and disruption reporting use persistent PostgreSQL data. The engine calculates same-aircraft cascading delays, flags planned and adjusted scheduling conflicts, and preserves original times when an operator adjusts a schedule.

## Architecture

Next.js App Router, React, TypeScript, and Tailwind CSS power the frontend. The browser signs in through Supabase Auth and calls FastAPI with a bearer token. FastAPI verifies the token and requires the `skyops_operator` grant before reading or changing operations data. SQLAlchemy and Psycopg access the private `skyops` PostgreSQL schema, and Alembic manages migrations. Caddy terminates HTTPS in front of the backend container. GitHub Actions runs CI, and EC2 and Vercel are the deployment targets.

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

Set the matching Supabase URL and publishable key in the frontend. Open [SkyOps](http://localhost:3000/) and sign in with a confirmed Supabase user who has operator access. The API exposes [health](http://127.0.0.1:8000/health) and [Swagger](http://127.0.0.1:8000/docs). [Operator setup instructions](backend/README.md)

For local Docker development, run these from the project root. This passes the backend environment at runtime and binds the API port to loopback.

```powershell
docker build -t skyops-api ./backend
docker run --rm --env-file backend/.env -p 127.0.0.1:8000:8000 skyops-api
```

## Tests and CI

From `backend/`, run `python -m pytest -q -W error` with the development requirements installed. From `frontend/`, run `npm run lint -- --max-warnings 0` and `npm run build`.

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

## Deploy the backend to AWS EC2

These are manual steps for an Ubuntu EC2 instance you have approved for deployment.

1. Give the instance a stable public address and point your API hostname, such as `api.skyops.example.com`, to it. Allow inbound TCP 80 and 443 in its security group. Restrict SSH on TCP 22 to your IP if you use SSH. Allow outbound traffic to Supabase and the container registry. Keep port 8000 private. [AWS security group guide](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/security-group-rules-reference.html)
2. SSH to your Ubuntu instance and install Docker Engine and the Compose plugin. Clone the authorized repository and check out the release commit, or transfer a clean copy of that commit to the host. Run the remaining steps from its project root. [Docker Engine installation for Ubuntu](https://docs.docker.com/engine/install/ubuntu/)

   ```bash
   sudo apt-get update
   sudo apt-get install -y ca-certificates curl
   sudo install -m 0755 -d /etc/apt/keyrings
   sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
   sudo chmod a+r /etc/apt/keyrings/docker.asc
   . /etc/os-release
   sudo tee /etc/apt/sources.list.d/docker.sources >/dev/null <<EOF
   Types: deb
   URIs: https://download.docker.com/linux/ubuntu
   Suites: ${UBUNTU_CODENAME:-$VERSION_CODENAME}
   Components: stable
   Architectures: $(dpkg --print-architecture)
   Signed-By: /etc/apt/keyrings/docker.asc
   EOF
   sudo apt-get update
   sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
   sudo docker compose version
   ```
3. Create the runtime environment file outside the checkout. Set `FRONTEND_ORIGIN` to the exact HTTPS origin users will open, including the Vercel hostname if you use it. Set the matching Supabase URL and publishable key. Use the Supabase direct PostgreSQL connection or the session pooler for IPv4. URL-encode password characters and append `?sslmode=verify-full&sslrootcert=/run/skyops/supabase-ca.crt` to the PostgreSQL URL, or merge those parameters with its existing query string. Download the project CA certificate from **Database → Settings → SSL Configuration** and put it at the path below. [Supabase TLS connection instructions](https://supabase.com/docs/guides/database/connecting-to-postgres#ssl)

   ```bash
   sudo install -d -m 0700 /etc/skyops
   sudo test -f /etc/skyops/backend.env || sudo install -m 0600 backend/production.env.example /etc/skyops/backend.env
   sudoedit /etc/skyops/backend.env
   sudo install -m 0644 /path/to/downloaded-supabase-ca.crt /etc/skyops/supabase-ca.crt
   ```

4. Put `SKYOPS_API_DOMAIN=api.skyops.example.com` in `deploy/.env`, using your actual hostname without a scheme. Keep the `skyops` schema outside Supabase's exposed Data API schemas. Configure operator access as described in the local setup. Back up the target database before applying release migrations.
5. Build, migrate, start, and verify. Caddy requests and renews a public certificate after DNS and ports 80 and 443 are reachable. It redirects HTTP to HTTPS and stores certificate state in a persistent Docker volume. The API container publishes no host port. [Caddy automatic HTTPS](https://caddyserver.com/docs/automatic-https)

   ```bash
   sudo docker compose --env-file deploy/.env -f deploy/compose.yaml build api
   sudo docker compose --env-file deploy/.env -f deploy/compose.yaml run --rm api python -m alembic upgrade head
   sudo docker compose --env-file deploy/.env -f deploy/compose.yaml up -d
   sudo docker compose --env-file deploy/.env -f deploy/compose.yaml ps
   curl -fsS https://api.skyops.example.com/health
   ```

The health endpoint checks that the API is running. After deploying the frontend, sign in as an operator and load Operations Overview to verify the Auth and database path. A single EC2 host provides one API instance. Record the release commit and retain a database backup before each upgrade.

## Deploy the frontend to Vercel

1. Import the authorized SkyOps Git repository into Vercel. Set **Root Directory** to `frontend`, **Framework Preset** to Next.js, **Node.js Version** to 24.x, **Install Command** to `npm ci`, and **Build Command** to `npm run build`. Leave the output directory at the framework default. [Vercel monorepo settings](https://vercel.com/docs/monorepos)
2. In the **Production** environment, set the variables in `frontend/production.env.example`. Use the Supabase URL, the publishable key, and the public HTTPS API URL as `NEXT_PUBLIC_API_URL`. Keep the PostgreSQL URL and privileged keys on the backend.
3. Deploy or redeploy after saving the variables. Update the EC2 backend's `FRONTEND_ORIGIN` if the final Vercel domain differs, then recreate the API with `sudo docker compose --env-file deploy/.env -f deploy/compose.yaml up -d --force-recreate api`. Production accepts one explicit frontend origin. Preview deployments need a separate matching backend configuration to access operations data.
4. Open the deployment, sign in with an approved operator, and verify that the dashboard and schedule load over HTTPS.
