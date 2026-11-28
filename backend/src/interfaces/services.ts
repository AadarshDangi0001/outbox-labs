import type { EmailStatus } from './models'

/** Document stored in the search index for every email. */
export interface EmailSearchDoc {
  id: string
  userId: string
  status: EmailStatus
  starred: boolean
  recipientEmail: string
  recipientName: string
  subject: string
  bodyText: string
  scheduledAt: string
  sentAt: string | null
}

export interface SearchQuery {
  userId: string
  text: string
  statuses: EmailStatus[]
  starredOnly: boolean
  order: 'scheduled_asc' | 'sent_desc'
  from: number
  size: number
}

/** Full-text search over emails. Elasticsearch in production, a no-op when not configured. */
export interface ISearchService {
  readonly enabled: boolean
  init(): Promise<void>
  indexMany(docs: EmailSearchDoc[]): Promise<void>
  update(id: string, patch: Partial<EmailSearchDoc>): Promise<void>
  remove(id: string): Promise<void>
  /** Returns matching ids in order, or null when search is unavailable (caller falls back to SQL). */
  search(query: SearchQuery): Promise<{ ids: string[]; total: number } | null>
  ping(): Promise<boolean>
}

/** Sends system emails such as the sign-up OTP. */
export interface ISystemMailer {
  send(to: string, subject: string, html: string, text: string): Promise<{ previewUrl: string | null }>
}

/** Something that can alert a user (Slack today). */
export interface INotifier {
  notify(userId: string, text: string): Promise<boolean>
}

export interface RateLimitDecision {
  allowed: boolean
  /** start of the current clock-hour window (ms) */
  windowStart: number
  /** start of the next window (ms) */
  nextWindowStart: number
  used: number
}
