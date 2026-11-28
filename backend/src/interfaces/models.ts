/** Database entities (camelCase versions of the SQL rows). */

export type EmailStatus = 'scheduled' | 'sending' | 'sent' | 'failed'

export interface User {
  id: string
  name: string
  email: string
  passwordHash: string | null
  googleId: string | null
  avatarUrl: string | null
  emailVerified: boolean
  createdAt: Date
}

export interface Sender {
  id: string
  userId: string
  name: string
  email: string
  smtpHost: string
  smtpPort: number
  smtpSecure: boolean
  smtpUser: string
  smtpPassEncrypted: string
  createdAt: Date
}

export interface Campaign {
  id: string
  userId: string
  senderId: string
  subject: string
  body: string
  startTime: Date
  delayMs: number
  hourlyLimit: number
  totalRecipients: number
  createdAt: Date
}

export interface Attachment {
  id: string
  campaignId: string
  fileName: string
  mimeType: string
  sizeBytes: number
  storagePath: string
}

/** An email row joined with its campaign + sender – what the API and worker need. */
export interface EmailRecord {
  id: string
  campaignId: string
  userId: string
  senderId: string
  senderName: string
  senderEmail: string
  recipientEmail: string
  recipientName: string
  subject: string
  body: string
  hourlyLimit: number
  status: EmailStatus
  scheduledAt: Date
  sentAt: Date | null
  attempts: number
  failureReason: string | null
  messageId: string | null
  previewUrl: string | null
  starred: boolean
  createdAt: Date
}

export interface SlackIntegration {
  userId: string
  teamId: string
  teamName: string
  channelId: string | null
  channelName: string | null
  webhookUrlEncrypted: string
  accessTokenEncrypted: string | null
  createdAt: Date
}
