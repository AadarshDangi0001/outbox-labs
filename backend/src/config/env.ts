import 'dotenv/config'
import { z } from 'zod'

/** "true" / "false" strings from .env → boolean */
const bool = (fallback: boolean) =>
  z
    .enum(['true', 'false'])
    .default(fallback ? 'true' : 'false')
    .transform((v) => v === 'true')

const optional = z
  .string()
  .optional()
  .transform((v) => (v && v.trim() !== '' ? v.trim() : undefined))

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),

  /** Public URL of this API (used to build OAuth redirect URLs) */
  APP_URL: z.url().default('http://localhost:4000'),
  /** Public URL of the React app (CORS + redirects after OAuth) */
  FRONTEND_URL: z.url().default('http://localhost:5173'),

  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1).default('redis://localhost:6379'),
  /** Namespace for every Redis key we create (queues, OTPs, counters) – keeps a shared Redis safe */
  REDIS_PREFIX: z.string().regex(/^[a-z0-9-]+$/).default('onb'),

  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN_DAYS: z.coerce.number().int().positive().default(7),
  COOKIE_NAME: z.string().default('onb_session'),
  COOKIE_SECURE: bool(false),
  /** 64 hex chars (32 bytes) – encrypts SMTP passwords and Slack tokens at rest */
  ENCRYPTION_KEY: z.string().regex(/^[0-9a-fA-F]{64}$/, 'ENCRYPTION_KEY must be 64 hex characters'),

  GOOGLE_CLIENT_ID: optional,
  GOOGLE_CLIENT_SECRET: optional,
  GOOGLE_REDIRECT_URI: optional,

  /** SMTP used for system mails (OTP). Leave empty in development to use an auto-created Ethereal inbox. */
  SMTP_HOST: optional,
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_SECURE: bool(false),
  SMTP_USER: optional,
  SMTP_PASS: optional,
  MAIL_FROM: z.string().default('ONB Scheduler <no-reply@onb.local>'),

  OTP_TTL_MINUTES: z.coerce.number().int().positive().default(10),
  OTP_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
  OTP_RESEND_COOLDOWN_SECONDS: z.coerce.number().int().nonnegative().default(60),

  SLACK_CLIENT_ID: optional,
  SLACK_CLIENT_SECRET: optional,
  SLACK_REDIRECT_URI: optional,

  ELASTICSEARCH_URL: optional,
  ELASTICSEARCH_USERNAME: optional,
  ELASTICSEARCH_PASSWORD: optional,
  ELASTICSEARCH_INDEX: z.string().default('emails'),

  START_WORKER_WITH_API: bool(true),
  WORKER_CONCURRENCY: z.coerce.number().int().positive().default(5),
  /** Minimum gap between two sends (global, across all workers) */
  MIN_SEND_INTERVAL_MS: z.coerce.number().int().nonnegative().default(2000),
  /** Hard cap per sender per clock hour; a campaign's own hourly limit can only lower it */
  MAX_EMAILS_PER_HOUR_PER_SENDER: z.coerce.number().int().positive().default(200),
  SEND_MAX_ATTEMPTS: z.coerce.number().int().positive().default(3),

  BULL_BOARD_USERNAME: z.string().default('admin'),
  BULL_BOARD_PASSWORD: z.string().min(6).default('change-me'),

  UPLOAD_DIR: z.string().default('uploads'),
  MAX_UPLOAD_MB: z.coerce.number().positive().default(10),
})

const parsed = schema.safeParse(process.env)

if (!parsed.success) {
  console.error('❌ Invalid environment variables:')
  for (const issue of parsed.error.issues) console.error(`   ${issue.path.join('.')}: ${issue.message}`)
  process.exit(1)
}

const raw = parsed.data

// nodemailer.createTestAccount() caches the first Ethereal account per process by default;
// every sender must get its own inbox, so turn that cache off.
process.env.ETHEREAL_CACHE ??= 'no'

export const env = {
  ...raw,
  isProduction: raw.NODE_ENV === 'production',
  googleRedirectUri: raw.GOOGLE_REDIRECT_URI ?? `${raw.APP_URL}/api/auth/google/callback`,
  slackRedirectUri: raw.SLACK_REDIRECT_URI ?? `${raw.APP_URL}/api/integrations/slack/callback`,
  googleEnabled: Boolean(raw.GOOGLE_CLIENT_ID && raw.GOOGLE_CLIENT_SECRET),
  slackEnabled: Boolean(raw.SLACK_CLIENT_ID && raw.SLACK_CLIENT_SECRET),
}

export type Env = typeof env
