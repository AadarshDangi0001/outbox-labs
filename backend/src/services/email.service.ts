import type { IAttachmentDao, IEmailDao } from '../interfaces/dao'
import type { EmailDto, EmailFilter, MailboxFolder, Paginated } from '../interfaces/dto'
import type { Attachment, EmailStatus } from '../interfaces/models'
import type { ISearchService } from '../interfaces/services'
import { NotFound } from '../utils/errors'
import type { EmailMapper } from './email-mapper'
import type { QueueService } from './queue.service'

export interface ListParams {
  folder: MailboxFolder
  search?: string
  filter: EmailFilter
  page: number
  pageSize: number
}

const FOLDER_STATUSES: Record<MailboxFolder, EmailStatus[]> = {
  scheduled: ['scheduled', 'sending'],
  sent: ['sent', 'failed'],
}

/** Read / update operations behind the Scheduled and Sent screens. */
export class EmailService {
  constructor(
    private readonly emails: IEmailDao,
    private readonly attachments: IAttachmentDao,
    private readonly search: ISearchService,
    private readonly queue: QueueService,
    private readonly mapper: EmailMapper,
  ) {}

  async list(userId: string, p: ListParams): Promise<Paginated<EmailDto>> {
    let statuses = FOLDER_STATUSES[p.folder]
    if (p.folder === 'sent' && (p.filter === 'sent' || p.filter === 'failed')) statuses = [p.filter]
    const starredOnly = p.filter === 'starred'
    const order = p.folder === 'scheduled' ? 'scheduled_asc' : 'sent_desc'
    const offset = (p.page - 1) * p.pageSize
    const text = p.search?.trim()

    let result: { items: Awaited<ReturnType<IEmailDao['list']>>['items']; total: number }

    // 1) full-text search in Elasticsearch, 2) fall back to SQL ILIKE if ES is off or down
    const hits = text
      ? await this.search.search({ userId, text, statuses, starredOnly, order, from: offset, size: p.pageSize })
      : null

    if (hits) {
      const rows = await this.emails.findByIds(hits.ids)
      const byId = new Map(rows.map((r) => [r.id, r]))
      result = { items: hits.ids.flatMap((id) => byId.get(id) ?? []), total: hits.total }
    } else {
      result = await this.emails.list({
        userId,
        statuses,
        starredOnly,
        search: text,
        order,
        limit: p.pageSize,
        offset,
      })
    }

    const attachments = await this.attachments.listByCampaigns([
      ...new Set(result.items.map((e) => e.campaignId)),
    ])
    return {
      items: result.items.map((e) => this.mapper.toDto(e, this.byCampaign(attachments, e.campaignId))),
      total: result.total,
      page: p.page,
      pageSize: p.pageSize,
      hasMore: offset + result.items.length < result.total,
    }
  }

  async get(userId: string, id: string): Promise<EmailDto> {
    const email = await this.emails.findById(id)
    if (!email || email.userId !== userId) throw NotFound('Email')
    const attachments = await this.attachments.listByCampaign(email.campaignId)
    return this.mapper.toDto(email, attachments)
  }

  counts(userId: string) {
    return this.emails.countByFolder(userId)
  }

  async toggleStar(userId: string, id: string): Promise<{ starred: boolean }> {
    const email = await this.emails.findById(id)
    if (!email || email.userId !== userId) throw NotFound('Email')
    const starred = !email.starred
    await this.emails.setStarred(id, userId, starred)
    await this.search.update(id, { starred })
    return { starred }
  }

  async delete(userId: string, id: string): Promise<void> {
    const deleted = await this.emails.softDelete(id, userId)
    if (!deleted) throw NotFound('Email')
    await this.queue.remove(id)
    await this.search.remove(id)
  }

  async getAttachment(userId: string, id: string): Promise<Attachment> {
    const attachment = await this.attachments.findForUser(id, userId)
    if (!attachment) throw NotFound('Attachment')
    return attachment
  }

  private byCampaign(list: Attachment[], campaignId: string) {
    return list.filter((a) => a.campaignId === campaignId)
  }
}
