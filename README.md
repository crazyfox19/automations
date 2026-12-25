# Job Search

A landing page that takes a CV and role preferences, stores the CV in Cloudflare R2, saves the search in Postgres and hands it to an n8n workflow. The workflow finds, verifies and scores remote jobs and writes them back to Postgres. `/results/[searchId]` shows them and refreshes every 15 seconds.

Stack: Next.js 16 (App Router), Tailwind 4, Prisma 7 with `@prisma/adapter-pg`, AWS SDK v3 against R2, zod.

## Run it locally

```bash
cp .env.example .env        # then fill in the R2 and webhook values
npm install                 # also runs prisma generate
npm run db:up               # Postgres 17 on localhost:5434 (docker compose)
npm run db:migrate          # applies prisma/migrations
npm run dev                 # http://localhost:3000
```

| Variable | What it is |
| --- | --- |
| `DATABASE_URL` | Postgres connection string. Local default points at the compose database on port 5434. |
| `R2_ACCOUNT_ID` | Cloudflare account ID (the R2 endpoint is `https://<id>.r2.cloudflarestorage.com`). |
| `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` | An R2 API token with Object Read & Write on the bucket. |
| `R2_BUCKET` | Bucket that stores the CVs (keys look like `cvs/<uuid>.pdf`). |
| `N8N_WEBHOOK_URL` | Production URL of the workflow's **Landing Page Webhook** node. |

## How a search flows

1. The browser checks the file (PDF or DOCX, 5 MB at most, real magic bytes) and asks `POST /api/upload-url` for a presigned PUT URL.
2. The browser uploads the CV straight to R2, so the file never passes through the app server.
3. `POST /api/search` checks the object in R2 again (size, type, first bytes), inserts a `searches` row and POSTs `{searchId, cvUrl, email, roles, locations, remoteOnly, name}` to n8n. `cvUrl` is a presigned GET valid for 7 days.
4. The browser goes to `/results/<searchId>`, which polls `GET /api/searches/<searchId>/jobs?limit=50` every 15 seconds. It returns the top jobs by score and the `total`; "Show more" raises the limit by 50, up to 1,000.

## R2 bucket CORS

The browser uploads directly to R2, so the bucket needs a CORS rule (R2 → bucket → Settings → CORS policy):

```json
[
  {
    "AllowedOrigins": ["http://localhost:3000", "https://job-search.13.140.216.48.sslip.io"],
    "AllowedMethods": ["PUT"],
    "AllowedHeaders": ["content-type"],
    "MaxAgeSeconds": 3600
  }
]
```

## Database

Tables and columns are snake_case and are shared with n8n, so keep them in step with `prisma/schema.prisma`:

- `searches`: id, name, email, cv_key, roles[] (free job titles), locations[] (countries or cities; empty means anywhere), remote_only (default false), status (pending, sent or failed), created_at, updated_at
- `jobs`: id, search_id → searches, title, company, location, score, reason, url (unique per search), source, apply_email, posted_at, status (new or applied), created_at, updated_at
- `applications`: id, job_id → jobs, status (drafted, approved or sent), to_email, subject, body, sent_at, created_at, updated_at

To deploy the schema to a hosted database, run `npm run db:deploy` with `DATABASE_URL` pointing at it. Only migrations are applied; no data is changed.

n8n upserts jobs with `ON CONFLICT (search_id, url)`. Two people's searches can find the same job; each keeps its own row.

Every day at 07:00 (Lagos time) the workflow loads each person's newest search (one per email) and runs them one after another.

## Hosting

The app runs on the self-hosted Coolify server as **job-search** (project `job-search`), built from `main` of this repository with Nixpacks on Node 22, at https://job-search.13.140.216.48.sslip.io. Its environment variables are the six in the table above, set in Coolify. Push to `main`, then redeploy in Coolify.

## n8n workflow

The workflow is **Job Search + Applications** on the self-hosted n8n (Coolify). A copy is in `n8n/job-search-workflow-coolify.json`. Before its first run:

1. Credentials already set on the Coolify n8n: **Job Search Postgres (Coolify)**, **OPENROUTER_API_KEY** (the scoring and drafting models go through OpenRouter) and **Cloudflare R2 (read-only)**. Still needed:
   - **RapidAPI (JSearch)**: Header Auth on **Fetch JSearch**, with the header `X-RapidAPI-Key` set to your key.
   - **Gmail** on **Send Digest Email**, **Ask Me To Approve** and **Send Application**.
2. Publish the workflow. `N8N_WEBHOOK_URL` is its production webhook, `<n8n URL>/webhook/job-search`. Until the workflow is published, new searches are saved but marked failed.
