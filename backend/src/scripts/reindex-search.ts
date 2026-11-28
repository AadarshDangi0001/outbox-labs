import { env } from '../config/env'
import { logger } from '../config/logger'
import { createContainer } from '../container'
import { EmailMapper } from '../services/email-mapper'

const BATCH = 500

/** Rebuilds the Elasticsearch index from Postgres (`npm run reindex`). */
async function main() {
  const c = createContainer()
  if (!c.search.enabled) throw new Error('ELASTICSEARCH_URL is not set')
  await c.search.init()
  const mapper = new EmailMapper(env.APP_URL)

  let cursor: string | undefined
  let indexed = 0
  for (;;) {
    const rows = await c.prisma.email.findMany({
      where: { deletedAt: null, ...(cursor ? { id: { gt: cursor } } : {}) },
      include: { campaign: { select: { subject: true, body: true } } },
      orderBy: { id: 'asc' },
      take: BATCH,
    })
    if (rows.length === 0) break
    cursor = rows[rows.length - 1].id

    await c.search.indexMany(
      rows.map((e) => mapper.toSearchDoc({ ...e, subject: e.campaign.subject, body: e.campaign.body })),
    )
    indexed += rows.length
    logger.info(`indexed ${indexed} emails`)
  }
  await c.close()
}

main().catch((err: unknown) => {
  logger.error({ err }, 'Reindex failed')
  process.exit(1)
})
