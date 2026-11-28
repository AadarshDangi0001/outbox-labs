import type { Logger } from '../config/logger'
import type { IAttachmentDao, IEmailDao } from '../interfaces/dao'
import type { ISearchService } from '../interfaces/services'
import type { NotificationQueue } from '../queues/queues'
import { htmlToText } from '../utils/text'
import type { RateLimiterService } from './rate-limiter.service'
import type { SenderService } from './sender.service'

export type DeliveryOutcome =
  | { type: 'sent'; messageId: string }
  | { type: 'skipped'; reason: string }
  | { type: 'rescheduled'; at: Date }

interface DeliverySettings {
  /** Server-wide cap; a campaign's hourly limit can only lower it */
  maxPerHourPerSender: number
  /** How long a `sending` lock is trusted before another worker may retry */
  lockLeaseMs: number
}

/**
 * The worker's business logic for one email:
 *   claim the row → check the hourly limit → send through SMTP → record the result.
 * BullMQ concerns (delays, retries) stay in the worker; this class only decides.
 */
export class DeliveryService {
  constructor(
    private readonly emails: IEmailDao,
    private readonly attachments: IAttachmentDao,
    private readonly senders: SenderService,
    private readonly rateLimiter: RateLimiterService,
    private readonly search: ISearchService,
    private readonly notifications: NotificationQueue,
    private readonly settings: DeliverySettings,
    private readonly logger: Logger,
  ) {}

  async deliver(emailId: string): Promise<DeliveryOutcome> {
    // 1. idempotency guard – only one worker can claim a scheduled email
    const claimed = await this.emails.claimForSending(emailId, this.settings.lockLeaseMs)
    if (!claimed) return { type: 'skipped', reason: 'already sent, deleted or being sent' }

    const email = await this.emails.findById(emailId)
    if (!email) return { type: 'skipped', reason: 'email no longer exists' }

    // 2. hourly limit per sender (Redis counter shared by every worker)
    const limit = Math.min(email.hourlyLimit, this.settings.maxPerHourPerSender)
    const decision = await this.rateLimiter.consume(email.senderId, limit)

    if (!decision.allowed) {
      const nextAt = await this.rateLimiter.reserveNextWindowSlot(email.senderId, decision.nextWindowStart)
      await this.emails.release(email.id, nextAt)
      await this.search.update(email.id, { status: 'scheduled', scheduledAt: nextAt.toISOString() })

      if (await this.rateLimiter.markLimitNotified(email.senderId, decision.windowStart)) {
        await this.notifications.add('rate-limit', {
          userId: email.userId,
          senderEmail: email.senderEmail,
          limit,
          windowStart: decision.windowStart,
          nextWindowStart: decision.nextWindowStart,
        })
      }
      this.logger.info({ emailId, sender: email.senderEmail, nextAt }, 'Hourly limit reached – moved to next hour')
      return { type: 'rescheduled', at: nextAt }
    }

    // 3. send
    const files = await this.attachments.listByCampaign(email.campaignId)
    const domain = email.senderEmail.split('@')[1] ?? 'onb.local'
    const result = await this.senders.send(email.senderId, {
      to: email.recipientEmail,
      subject: email.subject,
      html: email.body,
      text: htmlToText(email.body),
      // deterministic Message-ID: if a retry ever re-sends, mail servers can de-duplicate it
      messageId: `<${email.id}@${domain}>`,
      attachments: files.map((f) => ({ filename: f.fileName, path: f.storagePath, contentType: f.mimeType })),
    })

    // 4. record
    await this.emails.markSent(email.id, result.messageId, result.previewUrl)
    await this.search.update(email.id, { status: 'sent', sentAt: new Date().toISOString() })
    this.logger.info({ emailId, to: email.recipientEmail, preview: result.previewUrl }, 'Email sent')
    return { type: 'sent', messageId: result.messageId }
  }

  /** Called when sending threw. Final attempt → failed, otherwise back to scheduled for a retry. */
  async handleFailure(emailId: string, error: Error, finalAttempt: boolean): Promise<void> {
    if (finalAttempt) {
      await this.emails.markFailed(emailId, error.message)
      await this.search.update(emailId, { status: 'failed', sentAt: new Date().toISOString() })
      this.logger.error({ emailId, err: error }, 'Email failed permanently')
    } else {
      await this.emails.release(emailId, null, error.message)
      this.logger.warn({ emailId, err: error.message }, 'Email send failed – will retry')
    }
  }
}
