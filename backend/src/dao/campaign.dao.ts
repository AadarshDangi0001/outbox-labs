import type { Db } from '../db/prisma'
import type { CreateCampaignInput, ICampaignDao } from '../interfaces/dao'

export class CampaignDao implements ICampaignDao {
  constructor(private readonly db: Db) {}

  create(input: CreateCampaignInput, db: Db = this.db) {
    return db.campaign.create({ data: input })
  }
}
