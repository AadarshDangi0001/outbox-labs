import type { EmailStatus } from './models'

/** Shapes returned by the HTTP API (they match frontend/src/types). */

export interface UserDto {
  id: string
  name: string
  email: string
  avatarUrl: string
}

export interface SenderDto {
  id: string
  name: string
  email: string
}

export interface AttachmentDto {
  id: string
  name: string
  size: number
  url: string
  mimeType: string
}

export interface EmailDto {
  id: string
  sender: SenderDto
  recipient: { name: string; email: string }
  subject: string
  preview: string
  body: string
  status: EmailStatus
  scheduledAt: string
  sentAt?: string
  starred: boolean
  attachments: AttachmentDto[]
  previewUrl?: string
  failureReason?: string
}

export interface Paginated<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
  hasMore: boolean
}

export type MailboxFolder = 'scheduled' | 'sent'
export type EmailFilter = 'all' | 'starred' | 'sent' | 'failed'

export interface SlackStatusDto {
  configured: boolean
  connected: boolean
  teamName?: string
  channelName?: string
}
