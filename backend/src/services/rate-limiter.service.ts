import type { Redis } from 'ioredis'
import type { RateLimitDecision } from '../interfaces/services'
import { HOUR_MS, hourWindowStart } from '../utils/time'

/**
 * Atomic "take one slot if available" for a sender in the current hour window.
 * Runs as a Lua script so it is safe across many workers and servers.
 */
const CONSUME_SCRIPT = `
local used = redis.call('INCR', KEYS[1])
if used == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[2]) end
if used > tonumber(ARGV[1]) then
  redis.call('DECR', KEYS[1])
  return -1
end
return used
`

/** Per-sender hourly limits backed by Redis counters keyed by (sender, clock hour). */
export class RateLimiterService {
  constructor(
    private readonly redis: Redis,
    private readonly minSendIntervalMs: number,
  ) {}

  async consume(senderId: string, limit: number, now = Date.now()): Promise<RateLimitDecision> {
    const windowStart = hourWindowStart(now)
    const key = `ratelimit:sender:${senderId}:${windowStart}`
    const result = Number(await this.redis.eval(CONSUME_SCRIPT, 1, key, limit, 2 * HOUR_MS))
    return {
      allowed: result !== -1,
      used: result === -1 ? limit : result,
      windowStart,
      nextWindowStart: windowStart + HOUR_MS,
    }
  }

  /**
   * Gives a job that hit the limit a time slot in the next window. Slots are handed out
   * in arrival order and spaced by the minimum send interval, which keeps order stable.
   */
  async reserveNextWindowSlot(senderId: string, nextWindowStart: number): Promise<Date> {
    const key = `ratelimit:overflow:${senderId}:${nextWindowStart}`
    const position = await this.redis.incr(key)
    if (position === 1) await this.redis.pexpire(key, 2 * HOUR_MS)
    return new Date(nextWindowStart + (position - 1) * this.minSendIntervalMs)
  }

  /** True only for the first caller per sender + window (used to send one Slack alert). */
  async markLimitNotified(senderId: string, windowStart: number): Promise<boolean> {
    const ok = await this.redis.set(`ratelimit:notified:${senderId}:${windowStart}`, '1', 'PX', HOUR_MS, 'NX')
    return ok === 'OK'
  }
}
