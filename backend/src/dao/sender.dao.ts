import type { Db } from '../db/prisma'
import type { CreateSenderInput, ISenderDao } from '../interfaces/dao'

export class SenderDao implements ISenderDao {
  constructor(private readonly db: Db) {}

  listByUser(userId: string) {
    return this.db.sender.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } })
  }

  findById(id: string) {
    return this.db.sender.findUnique({ where: { id } })
  }

  create(input: CreateSenderInput) {
    return this.db.sender.create({ data: input })
  }
}
