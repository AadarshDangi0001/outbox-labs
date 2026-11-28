# ONB · Email Scheduler

This repo is my submission for the ReachInbox / Outbox Labs **"Full-stack Email Job Scheduler"** assignment. It has two parts:

- an **Express + TypeScript** API that schedules emails with **BullMQ delayed jobs**, without any cron, and stores data in **PostgreSQL through Prisma**
- a **React + TypeScript + Tailwind** dashboard built from the provided Figma file

**Live demo:** https://outbox-labs-alpha.vercel.app (frontend on Vercel, API + workers on Render, Postgres on Neon, Redis on Upstash). See [Deployment](#deployment).

```
outbox labs/
├── backend/            Express API + BullMQ workers (TypeScript, Prisma)
├── frontend/           React dashboard (Vite + Tailwind)
└── docker-compose.yml  Postgres, Redis, Elasticsearch (+ app images with --profile app)
```

## Getting started

### 1. Prerequisites

| Tool | Version | Used for |
| --- | --- | --- |
| Node.js | 20 or newer | API, worker, Vite dev server |
| PostgreSQL | 14 or newer | main database (accessed through Prisma) |
| Redis | 6.2 or newer | BullMQ queues, OTP codes, rate-limit counters |
| Elasticsearch | 8.x | email search. Optional: without it, search falls back to Postgres |

The quickest way to get Postgres, Redis and Elasticsearch is Docker:

```bash
docker compose up -d postgres redis elasticsearch
```

This creates the database `onb_scheduler` (user `onb`, password `onb_dev_password`). Redis runs with AOF persistence, so delayed jobs survive a Redis restart. Elasticsearch runs as a single node with security turned off (local use only).

### 2. Install

```bash
npm run install:all        # root (Husky) + backend + frontend
```

The backend's `npm install` also runs `prisma generate`.

### 3. Environment variables

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Every value is read from these files. Nothing is hard-coded. The backend checks all variables on start and stops with a clear message if one is missing or wrong.

**Backend (`backend/.env`), the ones you must set:**

| Variable | Example | Notes |
| --- | --- | --- |
| `DATABASE_URL` | `postgres://onb:onb_dev_password@localhost:5432/onb_scheduler` | Postgres connection |
| `REDIS_URL` | `redis://localhost:6379` | Redis connection |
| `JWT_SECRET` | output of `openssl rand -hex 32` | signs the session cookie and OAuth state (32+ chars) |
| `ENCRYPTION_KEY` | output of `openssl rand -hex 32` | 64 hex chars. Encrypts SMTP passwords and Slack webhooks stored in the DB |
| `APP_URL` | `http://localhost:4000` | public URL of the API |
| `FRONTEND_URL` | `http://localhost:5173` | CORS origin, and where users land after OAuth |
| `BULL_BOARD_USERNAME` / `BULL_BOARD_PASSWORD` | `admin` / `something-strong` | login for the queue dashboard |

**Backend, optional (each feature turns on when its variables are set):**

| Variable | Default | Notes |
| --- | --- | --- |
| `ELASTICSEARCH_URL` | — | e.g. `http://localhost:9200`. Leave empty to search with Postgres only |
| `REDIS_PREFIX` | `onb` | namespace for every Redis key, so a shared Redis stays safe |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | — | Google login (see [Google OAuth](#google-oauth)) |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` / `SMTP_USER` / `SMTP_PASS` / `MAIL_FROM` | — | mail server for sign-up OTP emails (see [OTP emails](#otp-emails-nodemailer)). Empty means an Ethereal test inbox |
| `SLACK_CLIENT_ID` / `SLACK_CLIENT_SECRET` / `SLACK_REDIRECT_URI` | — | Slack alerts (see [Slack OAuth](#slack-oauth)) |
| `WORKER_CONCURRENCY` | `5` | parallel jobs per worker process |
| `MIN_SEND_INTERVAL_MS` | `2000` | minimum gap between any two sends, across all workers |
| `MAX_EMAILS_PER_HOUR_PER_SENDER` | `200` | hard hourly cap per sender |
| `SEND_MAX_ATTEMPTS` | `3` | SMTP retries before an email is marked failed |
| `START_WORKER_WITH_API` | `true` | run the workers inside the API process. Set `false` to run them separately |
| `OTP_TTL_MINUTES` / `OTP_MAX_ATTEMPTS` / `OTP_RESEND_COOLDOWN_SECONDS` | `10` / `5` / `60` | OTP rules |
| `COOKIE_SECURE` | `false` | set `true` when the API is served over HTTPS |
| `UPLOAD_DIR` / `MAX_UPLOAD_MB` | `uploads` / `10` | attachment storage |

**Frontend (`frontend/.env`):**

| Variable | Example | Notes |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `http://localhost:4000/api` | backend URL. Locally it must match the backend's `APP_URL` + `/api`. In production it is `/api` (see [Deployment](#deployment)). It is baked in at build time, so redeploy after changing it |

### 4. Run

```bash
npm --prefix backend run dev      # applies Prisma migrations, then API + workers on http://localhost:4000
npm --prefix frontend run dev     # dashboard on http://localhost:5173
```

To run the worker as its own process (closer to production), set `START_WORKER_WITH_API=false` and run `npm --prefix backend run dev:worker`. You can start more than one.

| URL | What |
| --- | --- |
| http://localhost:5173 | dashboard |
| http://localhost:4000/api/health | DB / Redis / Elasticsearch status |
| http://localhost:4000/admin/queues | **Bull Board**, the live BullMQ dashboard (basic auth) |

### Database (Prisma)

The schema is in `backend/prisma/schema.prisma`, and migrations are in `backend/prisma/migrations/`. Run these in `backend/`:

| Command | What it does |
| --- | --- |
| `npm run db:deploy` | applies pending migrations. `dev` and `start` already run this |
| `npm run db:migrate` | after you edit the schema: creates a new migration and applies it |
| `npm run db:status` | shows which migrations are applied |
| `npm run db:studio` | opens Prisma Studio, a browser UI for the data |

### Ethereal (fake SMTP for campaign emails)

You don't need to set up anything. The first time a user opens Compose, the backend calls Nodemailer's `createTestAccount()`. That creates an **Ethereal** SMTP account and saves it as the user's sender, with the password encrypted. Choose **From → Add Ethereal sender** to create more senders.

Ethereal captures messages instead of delivering them. Each sent email stores its preview link, and the email detail page shows **"View delivered message in Ethereal"**.

### OTP emails (Nodemailer)

Signing up with email and password sends a 6-digit code. The code is stored hashed in Redis, expires after 10 minutes, and allows 5 attempts with a 60-second resend cooldown.

- **Development:** leave `SMTP_HOST` empty. The code goes to an Ethereal inbox, and the verify screen shows a link to open it.
- **Real inbox with Gmail:**
  1. Turn on 2-Step Verification on the Google account.
  2. Create an App Password at https://myaccount.google.com/apppasswords.
  3. Set these in `backend/.env`:

     ```env
     SMTP_HOST=smtp.gmail.com
     SMTP_PORT=465
     SMTP_SECURE=true
     SMTP_USER=you@gmail.com
     SMTP_PASS=<16-char app password>
     MAIL_FROM="ONB Scheduler <you@gmail.com>"
     ```

  Any other SMTP provider works the same way.

### Google OAuth

1. In [Google Cloud Console](https://console.cloud.google.com/), go to **APIs & Services → OAuth consent screen**. Choose External, add the scopes `openid`, `email` and `profile`, and add your account as a test user.
2. Go to **Credentials → Create credentials → OAuth client ID → Web application**:
   - Authorized JavaScript origin: `http://localhost:5173`
   - Authorized redirect URI: `http://localhost:4000/api/auth/google/callback`
3. Copy the client ID and secret into `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`, then restart the API.

### Slack OAuth

1. Go to https://api.slack.com/apps → **Create New App → From scratch**.
2. Under **OAuth & Permissions**, add the bot scope **`incoming-webhook`**.
3. Slack needs an **HTTPS** redirect URL, so expose the API with a tunnel such as `ngrok http 4000`. Add `https://<your-tunnel>/api/integrations/slack/callback` as a Redirect URL.
4. Set `SLACK_CLIENT_ID`, `SLACK_CLIENT_SECRET` and `SLACK_REDIRECT_URI` (that same HTTPS URL), then restart the API.
5. In the dashboard sidebar, choose **Integrations → Slack → Connect Slack** and pick a channel. Use **Send test** to check it.

The first time a sender reaches its hourly limit in a window, a message is posted to that channel. Users who haven't connected Slack are skipped without any error, and alerts start as soon as they connect, with no redeploy.

### Docker

```bash
docker compose --profile app up -d --build    # postgres, redis, elasticsearch, api, worker, web
```

| Image | Build | Runs |
| --- | --- | --- |
| API | `docker build -t onb-api ./backend` | `prisma migrate deploy`, then the API. The same image runs the worker: `docker run --env-file backend/.env onb-api node dist/worker.js` |
| Web | `docker build -t onb-web --build-arg VITE_API_BASE_URL=https://api.example.com/api ./frontend` | the built site, served by nginx |

### Deployment

The live demo uses managed services, so nothing runs on a single machine:

| Part | Service | Notes |
| --- | --- | --- |
| Frontend | Vercel | Root directory `frontend`, env `VITE_API_BASE_URL=/api` |
| API + workers | Render (web service) | Root directory `backend`. Build: `npm ci --include=dev && npm run build`. Start: `npm start` (runs migrations, then the API with workers) |
| PostgreSQL | Neon | `DATABASE_URL` with `?sslmode=require` |
| Redis | Upstash | `REDIS_URL` starting with `rediss://` (TLS) |

**One domain for the browser.** [`frontend/vercel.json`](frontend/vercel.json) forwards `/api/*` and `/admin/*` from Vercel to Render, and sends every other path to `index.html` so client-side routes work on refresh. The browser only ever talks to the Vercel domain, so the httpOnly session cookie is first-party and works with `sameSite: 'lax'`.

Because of that, the OAuth callbacks also go through the Vercel domain. On Render, set:

```env
NODE_ENV=production
APP_URL=https://outbox-labs-alpha.vercel.app
FRONTEND_URL=https://outbox-labs-alpha.vercel.app
GOOGLE_REDIRECT_URI=https://outbox-labs-alpha.vercel.app/api/auth/google/callback
SLACK_REDIRECT_URI=https://outbox-labs-alpha.vercel.app/api/integrations/slack/callback
COOKIE_SECURE=true
```

Register the same two callback URLs in Google Cloud Console and in the Slack app. Both accept several redirect URLs, so the local and ngrok ones can stay alongside them.

Bull Board in production: https://outbox-labs-alpha.vercel.app/admin/queues

### Scripts

```bash
npm run lint         # ESLint, both apps
npm run typecheck    # TypeScript, both apps
```

**Husky + lint-staged** run lint and type-check before each commit, only for the app whose files changed.

## Architecture

```
 React (Vite)  ──cookie session──▶  Express API ──────────────▶ PostgreSQL (source of truth)
     │                                  │  ├──────────────────▶ Elasticsearch (search index)
     │                                  │  └─ addBulk(jobId = emailId, delay) ─▶ Redis / BullMQ
     │                                  │                                          │
     │   Bull Board /admin/queues ◀─────┘                                          ▼
     │                                                       Worker(s) ── claim row (idempotent)
     │                                                          │        ── Redis hourly counter (Lua)
     │                                                          │        ── Nodemailer → Ethereal SMTP
     │                                                          │        ── limit hit? → notifications queue → Slack webhook
     └──────────── polls lists every 8s ◀───── status updates ──┘
```

The backend is split into layers. Each layer talks only to the layer below it, through interfaces:

| Layer | Folder | Responsibility |
| --- | --- | --- |
| Routes | `src/routes` | Maps URLs to controller methods and attaches the middleware |
| Controllers | `src/controllers` | Reads the HTTP request, validates it with zod (`src/validators`), and calls a service |
| Services | `src/services` | Business rules: auth + OTP, scheduling, delivery, rate limiting, Slack, search |
| DAO | `src/dao` | Database access through **Prisma** (`prisma/schema.prisma`). Each DAO implements an interface from `src/interfaces/dao.ts`, so services never import Prisma directly |
| Queues / Workers | `src/queues`, `src/workers` | BullMQ queue setup and job processors |
| Composition root | `src/container.ts` | The only file that uses `new`. All dependencies are wired here by hand |

This structure follows the SOLID principles:

- Each class has one job.
- Services depend on interfaces, not on concrete classes. For example, `ISearchService` has an Elasticsearch implementation and a no-op implementation, so either one can be swapped in.
- Changes to the database, Redis or Elasticsearch stay inside their own adapter.

## How it works

### Scheduling (no cron)
`POST /api/emails/schedule` does three things:

1. Inside one Postgres transaction, it inserts a `campaign` row and one `emails` row per recipient. Each row gets `scheduled_at = startTime + i × delayBetweenEmails`.
2. It adds one BullMQ job per email using `addBulk`, with `jobId = email.id` and `delay = scheduled_at − now`.
3. It indexes the emails in Elasticsearch.

No cron job or polling loop is involved. Redis wakes the worker when a job's delay is over.

### Persistence across restarts
- **Postgres is the source of truth.** Every state change is stored there: `scheduled → sending → sent | failed`.
- **The jobs live in Redis**, which runs with AOF persistence in docker-compose. When the API or worker restarts, BullMQ keeps each delayed job with its original timestamp, so nothing starts again from the beginning.
- **On every start, `QueueService.reconcile()`:**
  - unlocks rows that a crashed worker left in `sending`
  - re-creates any job that is missing from Redis, for example after a Redis wipe

  I tested this: a job deleted from Redis was re-created when the server restarted.

### Idempotency (no email is sent twice)
1. `jobId = emailId`, so adding the same email a second time does nothing.
2. Before sending, the worker runs one atomic conditional update (Prisma `updateMany`):

   ```sql
   UPDATE emails SET status='sending' WHERE id=$1 AND status='scheduled'
   ```

   Only one worker can win that update. Emails that are already sent or deleted are skipped.
3. The SMTP `Message-ID` is fixed as `<emailId@domain>`. If a crash happens after the SMTP server accepted the message, the retry reuses the same ID, and mail servers can drop the duplicate.

### Concurrency and the delay between sends
- `WORKER_CONCURRENCY` (default 5) is the number of jobs one worker process runs in parallel. You can run more than one `worker` process.
- The **minimum delay between sends** is enforced by BullMQ's Redis-backed limiter `{ max: 1, duration: MIN_SEND_INTERVAL_MS }`. The default is **2 seconds between any two sends**, and it holds across every worker.
- The per-campaign "Delay between 2 emails" from the Compose screen spaces out the `scheduled_at` times.

### Hourly rate limit (per sender)
- The counter key is `onb:ratelimit:sender:{senderId}:{hourWindowStart}`. A Lua script checks and increments it in one atomic step, so it stays correct across many workers and servers.
- The effective limit is `min(campaign hourly limit, MAX_EMAILS_PER_HOUR_PER_SENDER)`.
- When the limit is reached, the job is not dropped or failed. It gets a slot in the **next hour window**: `nextHour + n × MIN_SEND_INTERVAL_MS`, where `n` comes from a Redis `INCR`. The job is moved there with `job.moveToDelayed()` and the new time is saved in Postgres. Because `n` counts up, the original order is kept.
- The first time a sender hits its limit in a given window, a job goes onto the `notifications` queue. That job posts a **Slack message** to the channel the user connected.
- **Trade-off:** the windows are clock hours, not a rolling 60 minutes. This keeps the counters cheap and easy to reason about.

### Behaviour under load (1000+ emails at the same time)
- Inserts use Prisma `createManyAndReturn` in chunks of 2,000 rows (one INSERT per chunk), and jobs are added with `addBulk` in chunks of 500.
- In my local test, **1000 emails were scheduled in 0.69 s**.
- After that, the global limiter, the per-sender hourly counters and the next-window rescheduling spread the sending out without dropping anything.

### Auth
- **Google OAuth:** authorization-code flow using `google-auth-library`. A signed `state` plus a nonce cookie protect against CSRF.
- **Email + password sign-up:** the password is hashed with bcrypt. A **6-digit OTP is e-mailed with Nodemailer**. The OTP is stored as a hash in Redis with a TTL, an attempt limit and a resend cooldown. The account can only log in after the email is verified.
- The session is a JWT in an **httpOnly cookie**.

## Features

**Backend:**
- scheduler (BullMQ delayed jobs)
- persistence and restart recovery
- idempotent sending
- worker concurrency
- minimum send interval
- per-sender hourly limit with next-hour rescheduling
- Slack OAuth with rate-limit alerts
- Elasticsearch search
- Bull Board at `/admin/queues`
- multiple Ethereal senders
- attachments
- Google OAuth
- sign-up with email OTP
- health endpoint
- graceful shutdown
- Dockerfile

**Frontend:**
- Google login, plus email login, sign-up and OTP verify screens
- dashboard with Scheduled / Sent tabs and live updates
- Compose screen: CSV / TXT lead upload with a count of the emails found, start time, delay, hourly limit, rich-text editor, attachments, multiple senders
- tables with loading, empty and error states
- email detail with an Ethereal preview link
- search, filters and star
- Slack connect / test / disconnect
- fully responsive layout

**Database:** PostgreSQL with **Prisma** (schema in `backend/prisma/schema.prisma`, versioned migrations, typed client). It connects through the `pg` driver adapter, with the session pinned to UTC.

**Tooling:** ESLint (simple rules) for both apps, and Husky + lint-staged pre-commit checks. Docker images exist for the API, the worker and the web app.

## Assumptions and trade-offs
- **Fake SMTP:** sending accounts are **Ethereal** inboxes, as the brief asks. Messages are captured, not delivered, and each sent email links to its Ethereal preview.
- **OTP emails:** these need a real inbox, so they go through the SMTP account set in `.env` (for example a Gmail App Password). If none is set, they fall back to an Ethereal inbox and the preview link is shown in dev mode.
- **Slack redirect URL:** Slack requires an HTTPS redirect URL, so local development uses an ngrok tunnel (see [Slack OAuth](#slack-oauth)).
- **Live updates:** the frontend polls the lists every 8 seconds. WebSockets would be a nice upgrade but weren't needed for this scope.
- **Rate-limit windows:** clock hours, not a rolling window (explained above).
- **Hosting:** the live demo runs the API and workers on Render's free plan, which sleeps after 15 idle minutes. While it sleeps no worker is running, so emails due in that time go out late, when the service wakes and `reconcile()` runs. None are lost or sent twice. A paid always-on instance, or a separate worker process, avoids this.
