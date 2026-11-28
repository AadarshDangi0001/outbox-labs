# ONB · Email Scheduler — Backend

Express 5 + TypeScript API, with BullMQ workers on Redis, PostgreSQL via Prisma, Elasticsearch and Nodemailer. Setup, env variables and OAuth apps are covered in [../GUIDE.md](../GUIDE.md). How the system works is explained in [../README.md](../README.md).

```bash
cp .env.example .env   # set JWT_SECRET, ENCRYPTION_KEY
npm install            # also generates the Prisma client
npm run dev            # prisma migrate deploy, then API (+ workers when START_WORKER_WITH_API=true)
npm run dev:worker     # standalone worker
npm run build && npm start / npm run start:worker
npm run db:migrate     # after editing prisma/schema.prisma → new migration
npm run db:deploy | db:status | db:studio | reindex | lint | typecheck
```

## Folder structure

```
src/
  config/        env.ts (validated with zod), logger.ts (pino)
  db/            prisma.ts (Prisma client, pg driver adapter, UTC session)
  interfaces/    models.ts, dao.ts (DAO contracts), dto.ts (API shapes), services.ts (search/mailer/notifier contracts)
  dao/           user, sender, campaign, email, attachment, slack – Prisma queries behind DAO interfaces
  services/      auth, otp, google-oauth, token, crypto, system-mailer, sender, schedule, email,
                 delivery (worker logic), rate-limiter, queue (enqueue + reconcile), slack, search, email-mapper
  queues/        redis.ts, queues.ts, bull-board.ts
  workers/       email.worker.ts, notification.worker.ts, index.ts
  controllers/   auth, email, sender, slack, health
  routes/        index.ts (all /api routes)
  middlewares/   auth (cookie session), error-handler, security (rate limit, basic auth), upload (multer)
  validators/    zod schemas + parse()
  generated/     Prisma client (created by `prisma generate`, git-ignored)
  container.ts   composition root: wires every dependency
  app.ts         express app
  server.ts      API entry
  worker.ts      worker entry
prisma/
  schema.prisma  models → snake_case tables
  migrations/    Prisma migrations (0_init, …)
prisma.config.ts Prisma CLI config (reads DATABASE_URL)
```

## API

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/api/health` | – | DB / Redis / ES status |
| POST | `/api/auth/signup` · `/verify-email` · `/resend-otp` · `/login` · `/logout` | – | email auth + OTP |
| GET | `/api/auth/google` → `/api/auth/google/callback` | – | Google OAuth |
| GET | `/api/auth/me` | ✔ | current user |
| POST | `/api/emails/schedule` (multipart) | ✔ | schedule a campaign |
| GET | `/api/emails/folder/:folder?search&filter&page&pageSize` | ✔ | Scheduled / Sent lists |
| GET | `/api/emails/counts` | ✔ | sidebar counts |
| GET / DELETE | `/api/emails/:id` | ✔ | detail / delete |
| POST | `/api/emails/:id/star` | ✔ | toggle star |
| GET | `/api/attachments/:id` | ✔ | download attachment |
| GET / POST | `/api/senders` | ✔ | list / create Ethereal sender |
| GET | `/api/integrations/slack` · `/connect` · `/callback` | ✔ / ✔ / – | Slack status, OAuth |
| POST / DELETE | `/api/integrations/slack/test` · `/api/integrations/slack` | ✔ | test message / disconnect |
| – | `/admin/queues` | basic auth | Bull Board |

Errors always have this shape: `{ "error": { "code": "BAD_REQUEST", "message": "...", "details": { "field": "msg" } } }`.
