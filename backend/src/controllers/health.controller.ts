import type { Request, Response } from 'express'
import type { Redis } from 'ioredis'
import { prisma } from '../db/prisma'
import type { ISearchService } from '../interfaces/services'

export class HealthController {
  constructor(
    private readonly redis: Redis,
    private readonly search: ISearchService,
  ) {}

  check = async (_req: Request, res: Response) => {
    const [db, redis, elasticsearch] = await Promise.all([
      prisma.$queryRaw`SELECT 1`.then(() => true, () => false),
      this.redis.ping().then((r) => r === 'PONG', () => false),
      this.search.enabled ? this.search.ping() : Promise.resolve(null),
    ])
    const healthy = db && redis
    res.status(healthy ? 200 : 503).json({
      status: healthy ? 'ok' : 'degraded',
      db,
      redis,
      elasticsearch: elasticsearch ?? 'disabled',
      time: new Date().toISOString(),
    })
  }
}
