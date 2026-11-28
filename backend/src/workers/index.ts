import { logger } from '../config/logger'
import type { Container } from '../container'
import { createEmailWorker } from './email.worker'
import { createNotificationWorker } from './notification.worker'

/** Starts all workers after syncing the queue with the database. */
export async function startWorkers(c: Container) {
  await c.queue.reconcile(c.lockLeaseMs)

  const workers = [createEmailWorker(c), createNotificationWorker(c)]
  logger.info('🛠  Workers started (email-send, notifications)')

  return {
    async close() {
      await Promise.all(workers.map((w) => w.close()))
    },
  }
}
