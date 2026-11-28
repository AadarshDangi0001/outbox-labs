import { env } from './config/env'
import { logger } from './config/logger'
import { AttachmentDao } from './dao/attachment.dao'
import { CampaignDao } from './dao/campaign.dao'
import { EmailDao } from './dao/email.dao'
import { SenderDao } from './dao/sender.dao'
import { SlackDao } from './dao/slack.dao'
import { UserDao } from './dao/user.dao'
import { prisma } from './db/prisma'
import type { ISearchService } from './interfaces/services'
import { createEmailQueue, createNotificationQueue } from './queues/queues'
import { createRedis } from './queues/redis'
import { AuthService } from './services/auth.service'
import { CryptoService } from './services/crypto.service'
import { DeliveryService } from './services/delivery.service'
import { EmailMapper } from './services/email-mapper'
import { EmailService } from './services/email.service'
import { GoogleOAuthService } from './services/google-oauth.service'
import { OtpService } from './services/otp.service'
import { QueueService } from './services/queue.service'
import { RateLimiterService } from './services/rate-limiter.service'
import { ScheduleService } from './services/schedule.service'
import { ElasticSearchService, NoopSearchService } from './services/search.service'
import { SenderService } from './services/sender.service'
import { SlackService } from './services/slack.service'
import { SystemMailer } from './services/system-mailer.service'
import { TokenService } from './services/token.service'

/** A sending lock older than this is treated as abandoned (worker crashed mid-send). */
const LOCK_LEASE_MS = 5 * 60 * 1000

/**
 * Composition root: the only place where concrete classes are created and wired.
 * Everything else receives its dependencies through the constructor (DI by hand).
 */
export function createContainer() {
  const redis = createRedis()
  const emailQueue = createEmailQueue()
  const notificationQueue = createNotificationQueue()

  // data access
  const userDao = new UserDao(prisma)
  const senderDao = new SenderDao(prisma)
  const campaignDao = new CampaignDao(prisma)
  const emailDao = new EmailDao(prisma)
  const attachmentDao = new AttachmentDao(prisma)
  const slackDao = new SlackDao(prisma)

  // infrastructure services
  const crypto = new CryptoService(env.ENCRYPTION_KEY)
  const tokens = new TokenService(env.JWT_SECRET, env.JWT_EXPIRES_IN_DAYS)
  const mapper = new EmailMapper(env.APP_URL)
  const search: ISearchService = env.ELASTICSEARCH_URL
    ? new ElasticSearchService(
        {
          url: env.ELASTICSEARCH_URL,
          username: env.ELASTICSEARCH_USERNAME,
          password: env.ELASTICSEARCH_PASSWORD,
          index: env.ELASTICSEARCH_INDEX,
        },
        logger,
      )
    : new NoopSearchService()
  const systemMailer = new SystemMailer(
    {
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
      from: env.MAIL_FROM,
    },
    logger,
  )
  const rateLimiter = new RateLimiterService(redis, env.MIN_SEND_INTERVAL_MS)

  // domain services
  const otp = new OtpService(redis, systemMailer, crypto, {
    ttlMinutes: env.OTP_TTL_MINUTES,
    maxAttempts: env.OTP_MAX_ATTEMPTS,
    resendCooldownSeconds: env.OTP_RESEND_COOLDOWN_SECONDS,
  })
  const auth = new AuthService(userDao, otp)
  const google = new GoogleOAuthService(env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET, env.googleRedirectUri)
  const senders = new SenderService(senderDao, crypto, logger)
  const queue = new QueueService(emailQueue, emailDao, logger)
  const scheduler = new ScheduleService(
    (fn) => prisma.$transaction(fn, { timeout: 30_000 }),
    campaignDao,
    emailDao,
    attachmentDao,
    senders,
    queue,
    search,
    mapper,
    logger,
  )
  const emails = new EmailService(emailDao, attachmentDao, search, queue, mapper)
  const slack = new SlackService(
    {
      clientId: env.SLACK_CLIENT_ID,
      clientSecret: env.SLACK_CLIENT_SECRET,
      redirectUri: env.slackRedirectUri,
    },
    slackDao,
    crypto,
    tokens,
    logger,
  )
  const delivery = new DeliveryService(
    emailDao,
    attachmentDao,
    senders,
    rateLimiter,
    search,
    notificationQueue,
    { maxPerHourPerSender: env.MAX_EMAILS_PER_HOUR_PER_SENDER, lockLeaseMs: LOCK_LEASE_MS },
    logger,
  )

  return {
    prisma,
    redis,
    emailQueue,
    notificationQueue,
    search,
    tokens,
    auth,
    google,
    senders,
    scheduler,
    emails,
    queue,
    slack,
    delivery,
    lockLeaseMs: LOCK_LEASE_MS,

    async close() {
      senders.closeAll()
      await emailQueue.close()
      await notificationQueue.close()
      redis.disconnect()
      await prisma.$disconnect()
    },
  }
}

export type Container = ReturnType<typeof createContainer>
