import type { Db } from '../db/prisma'
import type { ISlackDao, UpsertSlackInput } from '../interfaces/dao'

export class SlackDao implements ISlackDao {
  constructor(private readonly db: Db) {}

  findByUser(userId: string) {
    return this.db.slackIntegration.findUnique({ where: { userId } })
  }

  upsert(input: UpsertSlackInput) {
    const { userId, ...data } = input
    return this.db.slackIntegration.upsert({
      where: { userId },
      create: input,
      update: data,
    })
  }

  async delete(userId: string) {
    await this.db.slackIntegration.deleteMany({ where: { userId } })
  }
}
