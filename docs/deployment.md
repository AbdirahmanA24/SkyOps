# Deploy SkyOps V1

V1 targets two Vercel Hobby projects and Supabase Free for a non-commercial portfolio deployment. Review the service limits before enabling public traffic. [Vercel Hobby](https://vercel.com/docs/plans/hobby) · [Supabase Free](https://supabase.com/pricing)

## 1. Prepare the database and operator access

- Keep the `skyops` schema outside Supabase Data API exposed schemas. The migrations revoke direct access for the public API roles.
- The release adds no migration. For a fresh database, apply the existing Alembic migrations from a trusted machine against a direct or session-pooler connection with TLS verification. Keep migration credentials out of the frontend. Follow [operator setup](../backend/README.md) to grant access to an approved account.
- Obtain the Supabase transaction-pooler URI on port 6543 and the project CA certificate for the runtime backend. [Supabase connection modes and TLS](https://supabase.com/docs/guides/database/connecting-to-postgres)

## 2. Configure and deploy the backend

Use the existing `skyops-api` Vercel project, backend root directory `backend`, the FastAPI preset, and Python 3.13. The repository sets a 30-second maximum function duration. [FastAPI on Vercel](https://vercel.com/docs/frameworks/backend/fastapi)

| Backend variable | Production setting |
| --- | --- |
| `SKYOPS_ENV` | `production` |
| `DATABASE_URL` | Supabase transaction-pooler URI on port 6543 |
| `SUPABASE_DB_CA_PEM` | Complete project CA certificate, including PEM markers |
| `SUPABASE_URL` | HTTPS Supabase project URL |
| `SUPABASE_PUBLISHABLE_KEY` | Publishable key for that project |
| `FRONTEND_ORIGIN` | Exact HTTPS frontend origin from the Vercel project. If `https://sky-ops.vercel.app` is the release domain, use that value without a path. |
| `DEMO_SIGNING_KEY` | A separate backend-only key generated with `secrets.token_urlsafe(32)` |

Before enabling demo traffic, configure the API project's firewall. Match **Request Path** starting with `/demo/`, choose a fixed 60-second window, allow 60 requests per IP, and return 429 when exceeded. Hobby offers one rate-limiting rule per project. Use an equivalent existing rule if one is already configured. The client debounces slider changes and spaces requests per tab. Requests from multiple tabs and guest sessions can still share a firewall budget. [Vercel WAF rate limiting](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting)

Deploy the backend first. The frontend must be able to reach the public API endpoint and CORS preflight without a Vercel login. The application still enforces operator authentication at its protected routes. [Deployment Protection](https://vercel.com/docs/deployment-protection)

## 3. Deploy the frontend and verify

Verify the frontend project `sky-ops` uses the `frontend/` root, Next.js preset, and Node.js 24.x. Set `NEXT_PUBLIC_API_URL` to the stable HTTPS backend origin. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to the same Supabase project used by the API. Redeploy the frontend after changing any public build-time variable.

- Load the frontend in a private window. Confirm the Altitude headline and the working delay slider.
- Confirm `GET /health` returns 200 and `GET /demo/preview?delay=60` returns five simulated flights. Confirm both preview access and the `/demo/actions` preflight are allowed from the frontend's exact origin.
- Set a non-default preview delay, launch the full simulation, and confirm the console has the same rotation and projections. Navigate and reload, then resolve the report and reset to the launch scenario. Exit and confirm a second browser context starts independently and a guest token cannot read operator flights.
- Sign in with an approved operator and confirm reads from the deployed console. Run test mutations in a separate environment.
- Confirm the firewall rule, watch function errors and usage, and check Supabase connection counts.

The API uses hostname and certificate verification with the transaction pooler, a small connection pool, and disabled automatic prepared statements. Function startup does not run migrations or create seed data. Local verification uses disposable PostgreSQL and simulated authentication, so it does not replace hosted smoke checks.
