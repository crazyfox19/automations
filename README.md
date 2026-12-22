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
2. The browser uploads the CV straight to R2. Vercel caps function request bodies at 4.5 MB, so the file never passes through the API.
3. `POST /api/search` checks the object in R2 again (size, type, first bytes), inserts a `searches` row and POSTs `{searchId, cvUrl, email, roles, regions, remoteOnly, name}` to n8n. `cvUrl` is a presigned GET valid for 7 days.
4. The browser goes to `/results/<searchId>`, which polls `GET /api/searches/<searchId>/jobs`.

## R2 bucket CORS

The browser uploads directly to R2, so the bucket needs a CORS rule (R2 → bucket → Settings → CORS policy):

```json
[
  {
    "AllowedOrigins": ["http://localhost:3000", "https://<your-vercel-domain>"],
    "AllowedMethods": ["PUT"],
    "AllowedHeaders": ["content-type"],
    "MaxAgeSeconds": 3600
  }
]
```

## Database

Tables and columns are snake_case and are shared with n8n, so keep them in step with `prisma/schema.prisma`:

- `searches`: id, name, email, cv_key, roles[], regions[], remote_only, status (pending, sent or failed), created_at, updated_at
- `jobs`: id, search_id → searches, title, company, location, score, reason, url (unique), source, apply_email, posted_at, status (new or applied), created_at, updated_at
- `applications`: id, job_id → jobs, status (drafted, approved or sent), to_email, subject, body, sent_at, created_at, updated_at

To deploy the schema to a hosted database, run `npm run db:deploy` with `DATABASE_URL` pointing at it. Only migrations are applied; no data is changed.

n8n upserts jobs with `ON CONFLICT (url)`. A job found again by a later search moves to that search's results.

## n8n workflow

The workflow is **Job Search + Applications** in n8n Cloud. Before its first run:

1. Create these credentials in n8n:
   - **Job Search Postgres (Coolify)**: Postgres, reachable from n8n Cloud, SSL on.
   - **RapidAPI (JSearch)**: Custom Auth (templated), with the header `X-RapidAPI-Key` set to your key.
   - **Cloudflare R2 (read-only)**: S3 type, endpoint `https://<account-id>.r2.cloudflarestorage.com`, region `auto`, force path style on, using a read-only R2 token.
   - Anthropic: the two Claude nodes use n8n's built-in AI credits (**Gateway credits**). Switch them to your own Anthropic credential if you prefer.
2. Put the bucket name in **Download CV From R2** and **Download CV For Attachment**.
3. Publish the workflow, then copy the production webhook URL into `N8N_WEBHOOK_URL` (locally and on Vercel).
