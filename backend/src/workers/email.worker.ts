import { DelayedError, Worker } from 'bullmq'
import { env } from '../config/env'
import { logger } from '../config/logger'
import type { Container } from '../container'
import { EMAIL_QUEUE, type SendEmailJob } from '../queues/queues'
import { bullConnection, QUEUE_PREFIX } from '../queues/redis'

/**
 * Processes `email-send` jobs.
 * - concurrency: how many jobs run in parallel on this process (WORKER_CONCURRENCY)
 * - limiter: at most 1 send every MIN_SEND_INTERVAL_MS across ALL workers (Redis-backed)
 */
export function createEmailWorker(c: Container): Worker<SendEmailJob> {
  const worker = new Worker<SendEmailJob>(
    EMAIL_QUEUE,
    async (job, token) => {
      const { emailId } = job.data
      try {
        const outcome = await c.delivery.deliver(emailId)
        if (outcome.type === 'rescheduled') {
          // hourly limit hit: park the same job until its slot in the next window
          await job.moveToDelayed(outcome.at.getTime(), token)
          throw new DelayedError()
        }
        return outcome
      } catch (err) {
        if (err instanceof DelayedError) throw err
        const finalAttempt = job.attemptsMade + 1 >= (job.opts.attempts ?? 1)
        await c.delivery.handleFailure(emailId, err as Error, finalAttempt)
        throw err
      }
    },
    {
      connection: bullConnection(),
      prefix: QUEUE_PREFIX,
      concurrency: env.WORKER_CONCURRENCY,
      limiter:
        env.MIN_SEND_INTERVAL_MS > 0 ? { max: 1, duration: env.MIN_SEND_INTERVAL_MS } : undefined,
    },
  )

  worker.on('failed', (job, err) => logger.warn({ jobId: job?.id, err: err.message }, 'email job failed'))
  worker.on('error', (err) => logger.error({ err }, 'email worker error'))
  return worker
}
