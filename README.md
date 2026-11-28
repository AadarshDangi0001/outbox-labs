# ONB · Email Scheduler

This repo is my submission for the ReachInbox / Outbox Labs **"Full-stack Email Job Scheduler"** assignment. It has two parts:

- an **Express + TypeScript** API that schedules emails with **BullMQ delayed jobs**, without any cron, and stores data in **PostgreSQL through Prisma**
- a **React + TypeScript + Tailwind** dashboard built from the provided Figma file

| Doc | What's inside |
| --- | --- |
| [GUIDE.md](GUIDE.md) | Step-by-step setup: Postgres, Redis, BullMQ, Elasticsearch, Google OAuth, Nodemailer / Gmail OTP, Ethereal, Slack OAuth, Docker, env reference |
| [TESTING.md](TESTING.md) | A checklist that walks through every requirement in the problem statement, with the expected result for each |

```
outbox labs/
├── backend/            Express API + BullMQ workers (TypeScript)
├── frontend/           React dashboard (Vite + Tailwind)
├── docker-compose.yml  Postgres, Redis, Elasticsearch (+ app images with --profile app)
├── GUIDE.md
└── TESTING.md
```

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
- **Slack redirect URL:** Slack requires an HTTPS redirect URL, so local development uses an ngrok tunnel. See GUIDE.md §6.
- **Live updates:** the frontend polls the lists every 8 seconds. WebSockets would be a nice upgrade but weren't needed for this scope.
- **Rate-limit windows:** clock hours, not a rolling window (explained above).
# outbox-labs
