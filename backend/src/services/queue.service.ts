import type { Logger } from '../config/logger'
import type { IEmailDao } from '../interfaces/dao'
import type { EmailQueue } from '../queues/queues'
import { chunk } from '../utils/time'

/** Everything that touches the BullMQ email queue goes through here. */
export class QueueService {
  constructor(
    private readonly queue: EmailQueue,
    private readonly emails: IEmailDao,
    private readonly logger: Logger,
  ) {}

  /**
   * Adds one delayed job per email. jobId = email id, so adding the same email twice
   * is a no-op in BullMQ (idempotent enqueue).
   */
  async enqueue(items: { id: string; scheduledAt: Date }[]): Promise<void> {
    const now = Date.now()
    for (const batch of chunk(items, 500)) {
      await this.queue.addBulk(
        batch.map((e) => ({
          name: 'send',
          data: { emailId: e.id },
          opts: { jobId: e.id, delay: Math.max(0, e.scheduledAt.getTime() - now) },
        })),
      )
    }
  }

  async remove(emailId: string): Promise<void> {
    const job = await this.queue.getJob(emailId)
    // an active job can't be removed; the worker will skip it because the row is deleted
    if (job && !(await job.isActive())) await job.remove().catch(() => undefined)
  }

  /**
   * Recovery after a restart: unlocks emails a crashed worker left in `sending` and
   * re-creates any missing job (e.g. Redis lost its data). Existing delayed jobs keep
   * their original time, so nothing restarts from scratch and nothing is sent twice.
   */
  async reconcile(leaseMs: number): Promise<{ unlocked: number; requeued: number }> {
    const unlocked = await this.emails.resetStaleSending(leaseMs)
    let requeued = 0
    let cursor: string | null = null

    for (;;) {
      const batch = await this.emails.findPendingBatch(cursor, 500)
      if (batch.length === 0) break
      cursor = batch[batch.length - 1].id

      const missing: { id: string; scheduledAt: Date }[] = []
      for (const email of batch) {
        const job = await this.queue.getJob(email.id)
        if (!job) {
          missing.push(email)
          continue
        }
        // a job that already completed/failed but the row is still `scheduled` needs a fresh run
        const state = await job.getState()
        if (state === 'completed' || state === 'failed') {
          await job.remove().catch(() => undefined)
          missing.push(email)
        }
      }
      if (missing.length) {
        await this.enqueue(missing)
        requeued += missing.length
      }
    }

    if (unlocked || requeued) this.logger.info({ unlocked, requeued }, 'Queue reconciled with database')
    return { unlocked, requeued }
  }
}
