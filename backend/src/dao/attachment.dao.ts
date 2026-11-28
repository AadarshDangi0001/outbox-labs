import type { Db } from '../db/prisma'
import type { IAttachmentDao } from '../interfaces/dao'
import type { Attachment } from '../interfaces/models'

export class AttachmentDao implements IAttachmentDao {
  constructor(private readonly db: Db) {}

  async createMany(campaignId: string, files: Omit<Attachment, 'id' | 'campaignId'>[], db: Db = this.db) {
    if (files.length === 0) return []
    return db.attachment.createManyAndReturn({
      data: files.map((f) => ({ ...f, campaignId })),
    })
  }

  listByCampaign(campaignId: string) {
    return this.listByCampaigns([campaignId])
  }

  async listByCampaigns(campaignIds: string[]) {
    if (campaignIds.length === 0) return []
    return this.db.attachment.findMany({
      where: { campaignId: { in: campaignIds } },
      orderBy: { createdAt: 'asc' },
    })
  }

  findForUser(id: string, userId: string) {
    return this.db.attachment.findFirst({ where: { id, campaign: { userId } } })
  }
}
