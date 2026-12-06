# Run SkyOps locally

1. In Supabase, open **Authentication → Users** and create or invite an operator with an email and password. Ensure the email is confirmed.
2. In the Supabase SQL Editor, run the following with the operator's email. This sets administrator-controlled authorization metadata.

   ```sql
   update auth.users
   set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"skyops_operator": true}'::jsonb
   where email = 'operator@example.com';
   ```

3. Set the backend's `DATABASE_URL`, `SUPABASE_URL`, and `SUPABASE_PUBLISHABLE_KEY` in its ignored `.env`. Set the frontend's `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `NEXT_PUBLIC_API_URL` in its ignored `.env.local`. For local development use `http://127.0.0.1:8000` for the API URL. Both Supabase URLs must point to the same project. Use the publishable key for both applications.
4. Keep the `skyops` schema out of the Supabase Data API's exposed schemas. FastAPI accesses it through PostgreSQL. The migration revokes direct grants from the API roles.

From the backend directory, using PowerShell:

```powershell
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

In a second terminal, from the frontend directory:

```powershell
npm ci
npm run dev
```

Open [SkyOps](http://localhost:3000), then sign in with the operator account. Install `requirements-dev.txt` to run tests. Set `TEST_DATABASE_URL` to a migrated, isolated PostgreSQL database to include the rollback-only database tests. See the root README for setup and deployment.
