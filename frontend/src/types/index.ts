export type EmailStatus = 'scheduled' | 'sending' | 'sent' | 'failed'

export type MailboxFolder = 'scheduled' | 'sent'

export interface User {
  id: string
  name: string
  email: string
  avatarUrl: string
}

export interface Sender {
  id: string
  name: string
  email: string
}

export interface Recipient {
  name: string
  email: string
}

export interface Attachment {
  id: string
  name: string
  /** Size in bytes */
  size: number
  url: string
  mimeType: string
}

export interface Email {
  id: string
  sender: Sender
  recipient: Recipient
  subject: string
  /** Plain-text snippet shown in the list */
  preview: string
  /** HTML body */
  body: string
  status: EmailStatus
  /** ISO date the email is (or was) scheduled for */
  scheduledAt: string
  /** ISO date the email was actually sent */
  sentAt?: string
  starred: boolean
  attachments: Attachment[]
  /** Ethereal "view message" link (fake SMTP) */
  previewUrl?: string
  failureReason?: string
}

export type EmailFilter = 'all' | 'starred' | 'sent' | 'failed'

export interface EmailListQuery {
  folder: MailboxFolder
  search?: string
  filter?: EmailFilter
  page?: number
  pageSize?: number
}

export interface Paginated<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
  hasMore: boolean
}

export interface MailboxCounts {
  scheduled: number
  sent: number
}

export interface ScheduleEmailPayload {
  senderId: string
  recipients: string[]
  subject: string
  body: string
  /** ISO date when sending should begin */
  startTime: string
  /** Seconds to wait between two emails */
  delayBetweenEmails: number
  /** Max emails sent per hour */
  hourlyLimit: number
  attachments: File[]
}

export interface ScheduleEmailResponse {
  campaignId: string
  scheduledCount: number
  firstSendAt: string
  lastSendAt: string
}

/** Returned by sign-up / resend: the code was e-mailed */
export interface OtpSent {
  email: string
  expiresAt: string
  resendAvailableAt: string
  /** Development only: link to the Ethereal inbox that received the code */
  devPreviewUrl?: string
}

export interface SlackStatus {
  configured: boolean
  connected: boolean
  teamName?: string
  channelName?: string
}
