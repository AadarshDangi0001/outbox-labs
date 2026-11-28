import type { Db } from '../db/prisma'
import type {
  Attachment,
  Campaign,
  EmailRecord,
  EmailStatus,
  Sender,
  SlackIntegration,
  User,
} from './models'

/** Runs `fn` inside one database transaction (all-or-nothing). */
export type TransactionRunner = <T>(fn: (tx: Db) => Promise<T>) => Promise<T>

/*
 * Data-access contracts. Services depend on these interfaces, not on Postgres,
 * so a DAO can be swapped (or mocked in tests) without touching business logic.
 * Methods that take an optional `db` can join a caller's transaction.
 */

export interface CreateUserInput {
  name: string
  email: string
  passwordHash?: string | null
  googleId?: string | null
  avatarUrl?: string | null
  emailVerified: boolean
}

export interface IUserDao {
  findById(id: string): Promise<User | null>
  findByEmail(email: string): Promise<User | null>
  findByGoogleId(googleId: string): Promise<User | null>
  create(input: CreateUserInput): Promise<User>
  updatePendingSignup(id: string, name: string, passwordHash: string): Promise<User>
  markEmailVerified(id: string): Promise<User>
  linkGoogle(id: string, googleId: string, avatarUrl: string | null): Promise<User>
}

export interface CreateSenderInput {
  userId: string
  name: string
  email: string
  smtpHost: string
  smtpPort: number
  smtpSecure: boolean
  smtpUser: string
  smtpPassEncrypted: string
}

export interface ISenderDao {
  listByUser(userId: string): Promise<Sender[]>
  findById(id: string): Promise<Sender | null>
  create(input: CreateSenderInput): Promise<Sender>
}

export interface CreateCampaignInput {
  userId: string
  senderId: string
  subject: string
  body: string
  startTime: Date
  delayMs: number
  hourlyLimit: number
  totalRecipients: number
}

export interface ICampaignDao {
  create(input: CreateCampaignInput, db?: Db): Promise<Campaign>
}

export interface NewEmailRow {
  recipientEmail: string
  recipientName: string
  scheduledAt: Date
}

export interface ListEmailsQuery {
  userId: string
  statuses: EmailStatus[]
  starredOnly: boolean
  search?: string
  /** restrict to these ids (used when Elasticsearch already did the text search) */
  ids?: string[]
  order: 'scheduled_asc' | 'sent_desc'
  limit: number
  offset: number
}

export interface IEmailDao {
  insertMany(
    campaign: Pick<Campaign, 'id' | 'userId' | 'senderId'>,
    rows: NewEmailRow[],
    db?: Db,
  ): Promise<{ id: string; scheduledAt: Date; recipientEmail: string; recipientName: string }[]>
  findById(id: string): Promise<EmailRecord | null>
  findByIds(ids: string[]): Promise<EmailRecord[]>
  list(query: ListEmailsQuery): Promise<{ items: EmailRecord[]; total: number }>
  countByFolder(userId: string): Promise<{ scheduled: number; sent: number }>
  setStarred(id: string, userId: string, starred: boolean): Promise<boolean>
  softDelete(id: string, userId: string): Promise<boolean>

  /** Atomically moves scheduled → sending. Returns false if another worker owns it / it is done. */
  claimForSending(id: string, leaseMs: number): Promise<boolean>
  markSent(id: string, messageId: string, previewUrl: string | null): Promise<void>
  markFailed(id: string, reason: string): Promise<void>
  /** Puts a claimed email back to `scheduled` (retry or next rate-limit window). */
  release(id: string, scheduledAt: Date | null, reason?: string): Promise<void>
  /** Emails that should be in the queue (used to rebuild jobs after Redis data loss). */
  findPendingBatch(afterId: string | null, limit: number): Promise<{ id: string; scheduledAt: Date }[]>
  /** Resets rows stuck in `sending` longer than the lease (worker crashed mid-send). */
  resetStaleSending(leaseMs: number): Promise<number>
}

export interface IAttachmentDao {
  createMany(
    campaignId: string,
    files: Omit<Attachment, 'id' | 'campaignId'>[],
    db?: Db,
  ): Promise<Attachment[]>
  listByCampaign(campaignId: string): Promise<Attachment[]>
  listByCampaigns(campaignIds: string[]): Promise<Attachment[]>
  findForUser(id: string, userId: string): Promise<Attachment | null>
}

export interface UpsertSlackInput {
  userId: string
  teamId: string
  teamName: string
  channelId: string | null
  channelName: string | null
  webhookUrlEncrypted: string
  accessTokenEncrypted: string | null
}

export interface ISlackDao {
  findByUser(userId: string): Promise<SlackIntegration | null>
  upsert(input: UpsertSlackInput): Promise<SlackIntegration>
  delete(userId: string): Promise<void>
}
