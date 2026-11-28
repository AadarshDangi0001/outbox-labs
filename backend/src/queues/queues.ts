import { Queue } from 'bullmq'
import { env } from '../config/env'
import { bullConnection, QUEUE_PREFIX } from './redis'

export const EMAIL_QUEUE = 'email-send'
export const NOTIFICATION_QUEUE = 'notifications'

export interface SendEmailJob {
  emailId: string
}

export interface RateLimitNotificationJob {
  userId: string
  senderEmail: string
  limit: number
  windowStart: number
  nextWindowStart: number
}

export function createEmailQueue() {
  return new Queue<SendEmailJob>(EMAIL_QUEUE, {
    connection: bullConnection(),
    prefix: QUEUE_PREFIX,
    defaultJobOptions: {
      attempts: env.SEND_MAX_ATTEMPTS,
      backoff: { type: 'exponential', delay: 5_000 },
      removeOnComplete: { age: 24 * 3600, count: 5_000 },
      removeOnFail: { age: 7 * 24 * 3600 },
    },
  })
}

export function createNotificationQueue() {
  return new Queue<RateLimitNotificationJob>(NOTIFICATION_QUEUE, {
    connection: bullConnection(),
    prefix: QUEUE_PREFIX,
    defaultJobOptions: {
      attempts: 5,
      backoff: { type: 'exponential', delay: 3_000 },
      removeOnComplete: { age: 24 * 3600 },
      removeOnFail: { age: 7 * 24 * 3600 },
    },
  })
}

export type EmailQueue = ReturnType<typeof createEmailQueue>
export type NotificationQueue = ReturnType<typeof createNotificationQueue>
