import fs from 'node:fs/promises'
import type { Logger } from '../config/logger'
import type { IAttachmentDao, ICampaignDao, IEmailDao, TransactionRunner } from '../interfaces/dao'
import type { ISearchService } from '../interfaces/services'
import { BadRequest } from '../utils/errors'
import { nameFromEmail } from '../utils/text'
import type { EmailMapper } from './email-mapper'
import type { QueueService } from './queue.service'
import type { SenderService } from './sender.service'

export interface ScheduleInput {
  senderId: string
  recipients: string[]
  subject: string
  body: string
  startTime: Date
  delayBetweenEmails: number
  hourlyLimit: number
}

export interface UploadedFile {
  originalname: string
  mimetype: string
  size: number
  path: string
}

export interface ScheduleResult {
  campaignId: string
  scheduledCount: number
  firstSendAt: string
  lastSendAt: string
}

/**
 * Turns one Compose submission into a campaign + one email row per recipient and
 * one delayed BullMQ job per email. Rows are written in a transaction first, so the
 * database is always the source of truth even if Redis is lost later.
 */
export class ScheduleService {
  constructor(
    private readonly runInTransaction: TransactionRunner,
    private readonly campaigns: ICampaignDao,
    private readonly emails: IEmailDao,
    private readonly attachments: IAttachmentDao,
    private readonly senders: SenderService,
    private readonly queue: QueueService,
    private readonly search: ISearchService,
    private readonly mapper: EmailMapper,
    private readonly logger: Logger,
  ) {}

  async schedule(userId: string, input: ScheduleInput, files: UploadedFile[]): Promise<ScheduleResult> {
    const sender = await this.senders.getOwned(input.senderId, userId)
    const recipients = [...new Set(input.recipients.map((r) => r.trim().toLowerCase()))]
    if (recipients.length === 0) throw BadRequest('Add at least one recipient')

    // never schedule in the past
    const start = Math.max(input.startTime.getTime(), Date.now())
    const delayMs = input.delayBetweenEmails * 1000

    try {
      const { campaign, inserted } = await this.runInTransaction(async (tx) => {
        const campaign = await this.campaigns.create(
          {
            userId,
            senderId: sender.id,
            subject: input.subject,
            body: input.body,
            startTime: new Date(start),
            delayMs,
            hourlyLimit: input.hourlyLimit,
            totalRecipients: recipients.length,
          },
          tx,
        )
        const inserted = await this.emails.insertMany(
          campaign,
          recipients.map((email, i) => ({
            recipientEmail: email,
            recipientName: nameFromEmail(email),
            scheduledAt: new Date(start + i * delayMs),
          })),
          tx,
        )
        await this.attachments.createMany(
          campaign.id,
          files.map((f) => ({
            fileName: f.originalname,
            mimeType: f.mimetype,
            sizeBytes: f.size,
            storagePath: f.path,
          })),
          tx,
        )
        return { campaign, inserted }
      })

      await this.queue.enqueue(inserted)
      await this.search.indexMany(
        inserted.map((e) =>
          this.mapper.toSearchDoc({
            ...e,
            userId,
            status: 'scheduled',
            starred: false,
            subject: input.subject,
            body: input.body,
            sentAt: null,
          }),
        ),
      )

      this.logger.info({ campaignId: campaign.id, count: inserted.length }, 'Campaign scheduled')
      return {
        campaignId: campaign.id,
        scheduledCount: inserted.length,
        firstSendAt: inserted[0].scheduledAt.toISOString(),
        lastSendAt: inserted[inserted.length - 1].scheduledAt.toISOString(),
      }
    } catch (err) {
      // don't leave orphan uploads behind when the DB write fails
      await Promise.all(files.map((f) => fs.unlink(f.path).catch(() => undefined)))
      throw err
    }
  }
}
