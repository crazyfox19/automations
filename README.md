# Job Search

A landing page that takes role preferences and, if the person wants, a CV, stores the CV in Cloudflare R2, saves the search in Postgres and hands it to n8n. n8n reads the CV, picks jobs that fit its level and the chosen places from eight job boards, scores them with an AI model and writes them back to Postgres, usually within 10 seconds. `/results/[searchId]` shows the jobs scoring 50 or more.

Stack: Next.js 16 (App Router), Tailwind 4, Prisma 7 with `@prisma/adapter-pg`, Better Auth, AWS SDK v3 against R2, zod.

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
| `N8N_WEBHOOK_URL` | Production URL of the main workflow's webhook, `<n8n URL>/webhook/job-search`. The CV reader's webhook is found from it (`…/webhook/cv-read`). |
| `N8N_WEBHOOK_SECRET` | Sent to both webhooks as `X-Webhook-Secret`. The same value goes in their Header Auth credential in n8n. |
| `BETTER_AUTH_SECRET` | Signs the sessions: a random value of 32 characters or more (`openssl rand -base64 32`). |
| `BETTER_AUTH_URL` | The site's own address, `http://localhost:3000` or `https://jobs.annastack.com`. |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | A Google OAuth web client with the redirect URI `<BETTER_AUTH_URL>/api/auth/callback/google`. |
| `JOBSEARCH_GMAIL_ADDRESS` / `JOBSEARCH_GMAIL_APP_PASSWORD` | The app's own Gmail and its app password. Sends the emails that confirm an address or set a new password (`src/lib/mail.ts`). |
| `EMAIL_LOG` | Local only: a file to write those emails to instead of sending them. `npm run dev` never sends; it writes `emails.log`. |
| `OWNER_EMAILS` | Comma-separated emails with no daily limits. Only counts for a verified email. |
| `OPENROUTER_API_KEY` | Writes the application emails and cover letters, and checks CVs. |

## How a search flows

1. As soon as a CV is picked, the browser checks the file (PDF, DOCX, JPG or PNG, 5 MB at most, real magic bytes), asks `POST /api/upload-url` for a presigned PUT URL and uploads the CV straight to R2, so the file never passes through the app server.
2. Once uploaded, `POST /api/cv-read` checks the object in R2 (size, type, first bytes) and asks n8n to read it. n8n stores the text, level, years, country and up to 3 fitting job titles in `cv_profiles`, so the search doesn't wait for it later. A picture (JPG, PNG, or a PDF with no text in it) is sent once to the same AI model, which copies out its text.
3. Job titles are chosen from the list in `src/lib/job-titles.json` (101 titles in 17 groups); the server accepts no others.
4. `POST /api/search` checks the CV again, inserts a `searches` row and POSTs `{searchId, cvUrl, email, roles, locations, places, remoteOnly, name}` to n8n. `cvUrl` is a presigned GET valid for 7 days; without a CV it is left out, a place is required, and jobs are matched on titles and places only.
5. The browser goes to `/results/<searchId>`, which polls `GET /api/searches/<searchId>/jobs?limit=40` every second while the search runs and every 15 seconds after. It returns the jobs scoring 50 or more and their `total`, those for the titles the person chose first, then those for the titles n8n added from the CV (under "Other titles that fit your CV"), highest score first in each; "Show more" raises the limit by 40, up to 1,000. The match email uses the same order.
6. **Apply** opens a job's popup (`GET /api/jobs/<jobId>`): why it fits, the first lines of the ad and how to apply. The search's owner can have an application email or a cover letter written from the search's CV (`POST /api/letters`, through OpenRouter, `src/lib/letter-writer.ts` and `src/lib/ai.ts`). An email opens in Gmail or another email app (`src/lib/apply-email.ts`); a cover letter is copied, or saved as a PDF from the browser's print view. Links can't attach files, so the person attaches their CV and sends it from their own mailbox. Nothing is ever sent for them.

## Accounts and limits

- Sign-in is with Google, or an email and a password of 10 characters or more, through Better Auth (`src/lib/auth.ts`). An email must be confirmed before the first sign-in (the link works for 24 hours); a link to set a new password works for 1 hour and signs the account out everywhere. Links go through `/api/email-link` to `/link-expired`, `/new-password` or the search form. Google and a password with the same email are one account; an unconfirmed sign-up loses its password when its owner comes in with Google, and is replaced by a newer sign-up.
- Searches made before sign-in existed attach to the account with the same verified email. Uploading, CV reading, searching, the dashboard and letters need a session; places, results pages and `/stop/<searchId>` are public. What was written from a CV is only ever returned to the search's owner.
- Each person has 5 searches, 5 letters and 3 CV checks a day, midnight to midnight in Lagos (`src/lib/limits.ts`). Ones that failed don't count. At most 10 CVs a day are read per person: each upload has a `cv_uploads` row, counted when it is first handed over. `OWNER_EMAILS` has no limits.
- `/dashboard` lists the person's searches, the daily email switch, the saved CV and what's left today. The newest search's row has **Stop emails**: the same setting as the switch, sent with the search's id, so it changes nothing when a newer search was made since. The tip of the day comes from `src/lib/tips.ts`; **Hide tips** sets the `hide-tips` cookie, so the server leaves the card out. **Delete CV** removes every CV file of the person from R2, its `cv_profiles` row and its `job_scores`, marks its `cv_uploads` rows as removed (they stay until the account is deleted, so the day's count does too), empties `cv_key` on their searches and turns the daily email off. It can be turned back on.
- **Check my CV** (`POST /api/cv-check`) compares the saved CV, or else the newest search's, with the ads of that search's 10 best-scored jobs that have one (`src/lib/cv-checks.ts`, `src/lib/cv-checker.ts`). The model only names a skill and quotes the ads and the CV; only quotes found there count (`src/lib/quoted.ts`), a point with none is dropped, and the text is written by code. The last result stays until the CV or the account is deleted.
- `/settings` shows the account, signed-in devices (Better Auth sessions), the same daily switch and what is kept. **Delete my account** (`DELETE /api/account`, `src/lib/account-delete.ts`) removes the R2 files first, then every row in one transaction; if storage fails, nothing in the database changes.
- `/privacy` says what is kept, where and why. Keep it true when something changes. Its contact address is in `src/lib/contact.ts`.

## R2 bucket CORS

The browser uploads directly to R2, so the bucket needs a CORS rule (R2 → bucket → Settings → CORS policy):

```json
[
  {
    "AllowedOrigins": ["http://localhost:3000", "https://job-search.13.140.216.48.sslip.io", "https://jobs.annastack.com"],
    "AllowedMethods": ["PUT"],
    "AllowedHeaders": ["content-type"],
    "MaxAgeSeconds": 3600
  }
]
```

## Database

Tables and columns are snake_case and are shared with n8n, so keep them in step with `prisma/schema.prisma`:

- `users`, `sessions`, `accounts`, `verifications`: Better Auth's. `users` also has the saved CV: cv_key, cv_name, cv_size, cv_saved_at
- `searches`: id, user_id → users (empty for older searches), counted (used one of the day's searches), name, email, cv_key, roles[] (titles from the list; older searches have free text), extra_roles[] (titles n8n added from the CV), locations[] and places (chosen places; empty means anywhere), remote_only (default false), daily_emails, status (pending, sent, failed, done or no_cv_text), created_at, updated_at
- `jobs`: id, search_id → searches, title, company, location, score, reason, url (unique per search), source, apply_email, description (the ad as plain text), from_cv (found for a title added from the CV, not one the person chose), posted_at, status (new; applied is left from an older flow), created_at, updated_at. Jobs scoring under 50 are kept but not shown or emailed.
- `letters`: id, user_id → users, job_id → jobs, kind (email or letter), subject, body (empty while it is being written), created_at
- `cv_profiles`: cv_key, status (reading, ready or failed), cv_text, level, years, country, roles[], reader (1 when every fact was checked against a quote; older ones are read once more), written by n8n
- `job_scores`: key (hash of the CV text, job, titles, places, remote setting and rubric version), cv_hash, score, reason, created_at, used_at. Written and reused by n8n; removed with the CV, or after 60 days unused
- `cv_uploads`: id, user_id → users, cv_key, created_at, read_at (when it used one of the day's CVs), removed_at
- `cv_checks`: id, user_id → users, cv_key, points (JSON: change, why, ads), ads (how many were compared), created_at, done_at. Only the last result keeps its cv_key, points and ads; the day's other rows are there to be counted.
- `job_pool`: jobs collected from the job boards every 3 hours by n8n, searched by title words
- `applications`: id, job_id → jobs, status (drafted; approved and sent are left from an older flow), to_email, subject, body, sent_at, created_at, updated_at. Nothing writes to it now; older rows stay until their search is deleted.

To deploy the schema to a hosted database, run `npm run db:deploy` with `DATABASE_URL` pointing at it. Only migrations are applied; no data is changed.

n8n upserts jobs with `ON CONFLICT (search_id, url)`. Two people's searches can find the same job; each keeps its own row.

Every day at 07:00 (Lagos time) the workflow loads each person's newest search (one per email, unless they turned daily emails off or it is more than 30 days old, counted in Lagos days: `src/lib/daily-end.ts`) and runs them one after another.

## Hosting

The app runs on the self-hosted Coolify server as **job-search** (project `job-search`), built from `main` of this repository with Nixpacks on Node 22, at https://jobs.annastack.com. The first address, https://job-search.13.140.216.48.sslip.io, still works for links in earlier emails. DNS is on Cloudflare: `jobs` is DNS-only, while `annastack.com` and `www` are proxied and a Redirect Rule (302, same path and query) sends them to `jobs.annastack.com` until a main site exists. Its environment variables are the ones in the table above, set in Coolify. Push to `main`, then redeploy in Coolify.

## How a job is scored

Each job is asked about alone, three times, and only what at least two answers agree on counts. The model (Claude Haiku 5.5) lists the ad's must-have skills, which of them the CV shows, the level and any limit on where people must live, each with a quote. It gives no score. Code checks every quote against the ad and the CV, drops what isn't there, and adds up fixed points. The reason is written from the same checked facts. The weights are in `n8n/scoring/rubric.js`, the checks in `facts.js` and the question in `ask.js`.

Code nodes can't import files, so after a change run `npm run scoring:build` (puts them in both workflow files), then import the workflows. Change `VERSION` in `rubric.js` whenever a score could move: older stored scores are then ignored. `npm run scoring:test` scores 20 made-up ads over and over with the real model, without reuse, and fails when one moves more than 3 points or a reason names a skill the CV lacks.

## n8n workflows

Three workflows run on the self-hosted n8n (Coolify). Copies are in `n8n/` (the sender address is replaced with `sender@example.com`):

| Workflow | File | What it does |
| --- | --- | --- |
| **Job Search + Applications** | `job-search-workflow-coolify.json` | Webhook `job-search` and the 07:00 run: loads the search and its CV profile, searches Himalayas live and `job_pool`, keeps jobs that fit the titles, level and places, scores the best 64 (40 for the 07:00 run), reusing stored scores, saves them, writes an application email for each new job scored 50 or more that takes email applications, then emails the match digest with **Apply by email** buttons. It never sends anything to an employer. |
| **Job Search: Read CV** | `job-search-read-cv-workflow.json` | Webhook `cv-read` (and called by the main workflow when needed): reads the CV text from R2 and stores its profile in `cv_profiles`. |
| **Job Search: Job Pool** | `job-search-job-pool-workflow.json` | Every 3 hours: fills `job_pool` from We Work Remotely, RemoteOK, Arbeitnow, Remotive, Jobicy, Working Nomads and, once a day, JSearch. |

Credentials on the Coolify n8n: **Job Search Postgres (Coolify)**, **OPENROUTER_API_KEY** (scoring and CV reading go through OpenRouter), **Cloudflare R2 (read-only)**, **Job Search webhooks (X-Webhook-Secret)** (Header Auth, both webhooks), **RapidAPI (JSearch)** (Header Auth, `X-RapidAPI-Key`) and **Gmail SMTP (Job Search sender)**. Until the main workflow is published, new searches are saved but marked failed.
