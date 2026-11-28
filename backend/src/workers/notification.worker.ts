import { Worker } from 'bullmq'
import { logger } from '../config/logger'
import type { Container } from '../container'
import { NOTIFICATION_QUEUE, type RateLimitNotificationJob } from '../queues/queues'
import { bullConnection, QUEUE_PREFIX } from '../queues/redis'

const time = (ms: number) =>
  new Date(ms).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }) + ' UTC'

/** Sends the "hourly limit reached" Slack alert (retried by BullMQ if Slack is down). */
export function createNotificationWorker(c: Container): Worker<RateLimitNotificationJob> {
  const worker = new Worker<RateLimitNotificationJob>(
    NOTIFICATION_QUEUE,
    async (job) => {
      const { userId, senderEmail, limit, windowStart, nextWindowStart } = job.data
      const text =
        `:warning: *Hourly sending limit reached*\n` +
        `Sender \`${senderEmail}\` hit its limit of *${limit} emails/hour* ` +
        `(window ${time(windowStart)} – ${time(nextWindowStart)}).\n` +
        `Remaining emails were moved to the next hour and will go out automatically.`
      const delivered = await c.slack.notify(userId, text)
      return { delivered }
    },
    { connection: bullConnection(), prefix: QUEUE_PREFIX, concurrency: 2 },
  )

  worker.on('completed', (job, result: { delivered: boolean }) =>
    logger.info({ userId: job.data.userId, delivered: result.delivered }, 'Rate-limit notification processed'),
  )
  worker.on('error', (err) => logger.error({ err }, 'notification worker error'))
  return worker
}
