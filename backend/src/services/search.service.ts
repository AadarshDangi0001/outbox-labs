import { Client } from '@elastic/elasticsearch'
import type { Logger } from '../config/logger'
import type { EmailSearchDoc, ISearchService, SearchQuery } from '../interfaces/services'

interface EsSettings {
  url: string
  username?: string
  password?: string
  index: string
}

/**
 * Elasticsearch-backed email search. Every failure is logged and swallowed so that
 * search problems never break scheduling or sending – the API falls back to SQL.
 */
export class ElasticSearchService implements ISearchService {
  readonly enabled = true
  private readonly client: Client
  private readonly index: string

  constructor(
    settings: EsSettings,
    private readonly logger: Logger,
  ) {
    this.index = settings.index
    this.client = new Client({
      node: settings.url,
      // fail fast: a slow search cluster must never block scheduling or the API
      requestTimeout: 5_000,
      maxRetries: 1,
      auth: settings.username ? { username: settings.username, password: settings.password ?? '' } : undefined,
    })
  }

  async init(): Promise<void> {
    try {
      const exists = await this.client.indices.exists({ index: this.index })
      if (exists) return
      await this.client.indices.create({
        index: this.index,
        mappings: {
          properties: {
            id: { type: 'keyword' },
            userId: { type: 'keyword' },
            status: { type: 'keyword' },
            starred: { type: 'boolean' },
            recipientEmail: { type: 'text', fields: { raw: { type: 'keyword' } } },
            recipientName: { type: 'text' },
            subject: { type: 'text' },
            bodyText: { type: 'text' },
            scheduledAt: { type: 'date' },
            sentAt: { type: 'date' },
          },
        },
      })
      this.logger.info({ index: this.index }, 'Created Elasticsearch index')
    } catch (err) {
      this.logger.warn({ err }, 'Elasticsearch init failed – search will use the database')
    }
  }

  async indexMany(docs: EmailSearchDoc[]): Promise<void> {
    if (docs.length === 0) return
    try {
      const operations = docs.flatMap((doc) => [{ index: { _index: this.index, _id: doc.id } }, doc])
      const res = await this.client.bulk({ operations, refresh: 'wait_for' })
      if (res.errors) this.logger.warn('Some emails could not be indexed in Elasticsearch')
    } catch (err) {
      this.logger.warn({ err }, 'Elasticsearch bulk index failed')
    }
  }

  async update(id: string, patch: Partial<EmailSearchDoc>): Promise<void> {
    try {
      await this.client.update({ index: this.index, id, doc: patch, retry_on_conflict: 3 })
    } catch (err) {
      this.logger.warn({ err, id }, 'Elasticsearch update failed')
    }
  }

  async remove(id: string): Promise<void> {
    try {
      await this.client.delete({ index: this.index, id })
    } catch (err) {
      this.logger.debug({ err, id }, 'Elasticsearch delete failed')
    }
  }

  async search(q: SearchQuery): Promise<{ ids: string[]; total: number } | null> {
    try {
      const res = await this.client.search<EmailSearchDoc>({
        index: this.index,
        from: q.from,
        size: q.size,
        _source: false,
        track_total_hits: true,
        query: {
          bool: {
            filter: [
              { term: { userId: q.userId } },
              { terms: { status: q.statuses } },
              ...(q.starredOnly ? [{ term: { starred: true } }] : []),
            ],
            must: [
              {
                multi_match: {
                  query: q.text,
                  type: 'bool_prefix',
                  fields: ['subject^3', 'recipientName^2', 'recipientEmail^2', 'bodyText'],
                },
              },
            ],
          },
        },
        sort:
          q.order === 'scheduled_asc'
            ? [{ scheduledAt: 'asc' as const }]
            : [{ sentAt: { order: 'desc' as const, missing: '_last' } }],
      })
      const total = typeof res.hits.total === 'number' ? res.hits.total : (res.hits.total?.value ?? 0)
      return { ids: res.hits.hits.map((h) => String(h._id)), total }
    } catch (err) {
      this.logger.warn({ err }, 'Elasticsearch search failed – falling back to SQL')
      return null
    }
  }

  async ping(): Promise<boolean> {
    try {
      return await this.client.ping()
    } catch {
      return false
    }
  }
}

/** Used when ELASTICSEARCH_URL is not set. */
export class NoopSearchService implements ISearchService {
  readonly enabled = false
  async init() {}
  async indexMany() {}
  async update() {}
  async remove() {}
  async search() {
    return null
  }
  async ping() {
    return false
  }
}
