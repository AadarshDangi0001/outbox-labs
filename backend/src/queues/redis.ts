import type { RedisOptions as BullRedisOptions } from 'bullmq'
import { Redis } from 'ioredis'
import { env } from '../config/env'

/** Connection options for BullMQ (it opens its own connections from these). */
export function bullConnection(): BullRedisOptions {
  // maxRetriesPerRequest: null is required by BullMQ workers (blocking commands must not time out)
  return { url: env.REDIS_URL, maxRetriesPerRequest: null }
}

/** BullMQ key prefix, so our queues never mix with other apps on the same Redis. */
export const QUEUE_PREFIX = env.REDIS_PREFIX

/** Shared client for our own keys (OTP codes, rate-limit counters, flags), all under "<prefix>:". */
export function createRedis(): Redis {
  return new Redis(env.REDIS_URL, { maxRetriesPerRequest: 3, keyPrefix: `${env.REDIS_PREFIX}:` })
}
