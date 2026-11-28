import type { Db } from '../db/prisma'
import type { Prisma } from '../generated/prisma/client'
import type { IEmailDao, ListEmailsQuery, NewEmailRow } from '../interfaces/dao'
import type { Campaign, EmailRecord } from '../interfaces/models'
import { chunk } from '../utils/time'

/** Relations needed to build an EmailRecord (subject/body live on the campaign). */
const WITH_RELATIONS = {
  campaign: { select: { subject: true, body: true, hourlyLimit: true } },
  sender: { select: { name: true, email: true } },
} satisfies Prisma.EmailInclude

type EmailWithRelations = Prisma.EmailGetPayload<{ include: typeof WITH_RELATIONS }>

function toRecord(e: EmailWithRelations): EmailRecord {
  return {
    id: e.id,
    campaignId: e.campaignId,
    userId: e.userId,
    senderId: e.senderId,
    senderName: e.sender.name,
    senderEmail: e.sender.email,
    recipientEmail: e.recipientEmail,
    recipientName: e.recipientName,
    subject: e.campaign.subject,
    body: e.campaign.body,
    hourlyLimit: e.campaign.hourlyLimit,
    status: e.status,
    scheduledAt: e.scheduledAt,
    sentAt: e.sentAt,
    attempts: e.attempts,
    failureReason: e.failureReason,
    messageId: e.messageId,
    previewUrl: e.previewUrl,
    starred: e.starred,
    createdAt: e.createdAt,
  }
}

const ORDER_BY: Record<ListEmailsQuery['order'], Prisma.EmailOrderByWithRelationInput[]> = {
  scheduled_asc: [{ scheduledAt: 'asc' }, { createdAt: 'asc' }],
  sent_desc: [{ sentAt: { sort: 'desc', nulls: 'last' } }, { updatedAt: 'desc' }],
}

/** Rows per INSERT – keeps us far below Postgres' 65k bind-parameter limit. */
const INSERT_CHUNK = 2_000

export class EmailDao implements IEmailDao {
  constructor(private readonly db: Db) {}

  async insertMany(campaign: Pick<Campaign, 'id' | 'userId' | 'senderId'>, rows: NewEmailRow[], db: Db = this.db) {
    const inserted: { id: string; scheduledAt: Date; recipientEmail: string; recipientName: string }[] = []
    for (const part of chunk(rows, INSERT_CHUNK)) {
      const created = await db.email.createManyAndReturn({
        data: part.map((r) => ({
          campaignId: campaign.id,
          userId: campaign.userId,
          senderId: campaign.senderId,
          recipientEmail: r.recipientEmail,
          recipientName: r.recipientName,
          scheduledAt: r.scheduledAt,
        })),
        select: { id: true, scheduledAt: true, recipientEmail: true, recipientName: true },
      })
      inserted.push(...created)
    }
    // keep the order the recipients were given in (it drives the send order)
    const position = new Map(rows.map((r, i) => [r.recipientEmail, i]))
    return inserted.sort((a, b) => (position.get(a.recipientEmail) ?? 0) - (position.get(b.recipientEmail) ?? 0))
  }

  async findById(id: string) {
    const email = await this.db.email.findFirst({ where: { id, deletedAt: null }, include: WITH_RELATIONS })
    return email ? toRecord(email) : null
  }

  async findByIds(ids: string[]) {
    if (ids.length === 0) return []
    const emails = await this.db.email.findMany({
      where: { id: { in: ids }, deletedAt: null },
      include: WITH_RELATIONS,
    })
    return emails.map(toRecord)
  }

  async list(q: ListEmailsQuery) {
    const where: Prisma.EmailWhereInput = {
      userId: q.userId,
      deletedAt: null,
      status: { in: q.statuses },
      ...(q.starredOnly ? { starred: true } : {}),
      ...(q.ids ? { id: { in: q.ids } } : {}),
      ...(q.search
        ? {
            OR: [
              { recipientEmail: { contains: q.search, mode: 'insensitive' } },
              { recipientName: { contains: q.search, mode: 'insensitive' } },
              { campaign: { subject: { contains: q.search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    }

    const [total, emails] = await Promise.all([
      this.db.email.count({ where }),
      this.db.email.findMany({
        where,
        include: WITH_RELATIONS,
        orderBy: ORDER_BY[q.order],
        take: q.limit,
        skip: q.offset,
      }),
    ])
    return { items: emails.map(toRecord), total }
  }

  async countByFolder(userId: string) {
    const groups = await this.db.email.groupBy({
      by: ['status'],
      where: { userId, deletedAt: null },
      _count: { _all: true },
    })
    const count = (statuses: string[]) =>
      groups.filter((g) => statuses.includes(g.status)).reduce((sum, g) => sum + g._count._all, 0)
    return { scheduled: count(['scheduled', 'sending']), sent: count(['sent', 'failed']) }
  }

  async setStarred(id: string, userId: string, starred: boolean) {
    const { count } = await this.db.email.updateMany({ where: { id, userId, deletedAt: null }, data: { starred } })
    return count > 0
  }

  async softDelete(id: string, userId: string) {
    const { count } = await this.db.email.updateMany({
      where: { id, userId, deletedAt: null },
      data: { deletedAt: new Date() },
    })
    return count > 0
  }

  async claimForSending(id: string, leaseMs: number) {
    // One conditional UPDATE = the idempotency guard: only one worker can win it,
    // and sent / deleted emails are never picked up again.
    const { count } = await this.db.email.updateMany({
      where: {
        id,
        deletedAt: null,
        OR: [{ status: 'scheduled' }, { status: 'sending', lockedAt: { lt: new Date(Date.now() - leaseMs) } }],
      },
      data: { status: 'sending', lockedAt: new Date(), attempts: { increment: 1 } },
    })
    return count > 0
  }

  async markSent(id: string, messageId: string, previewUrl: string | null) {
    await this.db.email.update({
      where: { id },
      data: { status: 'sent', sentAt: new Date(), lockedAt: null, messageId, previewUrl, failureReason: null },
    })
  }

  async markFailed(id: string, reason: string) {
    await this.db.email.update({
      where: { id },
      data: { status: 'failed', sentAt: new Date(), lockedAt: null, failureReason: reason.slice(0, 1000) },
    })
  }

  async release(id: string, scheduledAt: Date | null, reason?: string) {
    await this.db.email.updateMany({
      where: { id, status: 'sending' },
      data: {
        status: 'scheduled',
        lockedAt: null,
        ...(scheduledAt ? { scheduledAt } : {}),
        ...(reason ? { failureReason: reason } : {}),
      },
    })
  }

  findPendingBatch(afterId: string | null, limit: number) {
    return this.db.email.findMany({
      where: { status: 'scheduled', deletedAt: null, ...(afterId ? { id: { gt: afterId } } : {}) },
      select: { id: true, scheduledAt: true },
      orderBy: { id: 'asc' },
      take: limit,
    })
  }

  async resetStaleSending(leaseMs: number) {
    const { count } = await this.db.email.updateMany({
      where: { status: 'sending', lockedAt: { lt: new Date(Date.now() - leaseMs) } },
      data: { status: 'scheduled', lockedAt: null },
    })
    return count
  }
}
