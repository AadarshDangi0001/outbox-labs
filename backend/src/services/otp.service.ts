import crypto from 'node:crypto'
import type { Redis } from 'ioredis'
import type { ISystemMailer } from '../interfaces/services'
import { BadRequest, TooManyRequests } from '../utils/errors'
import { escapeHtml } from '../utils/text'
import type { CryptoService } from './crypto.service'

interface OtpSettings {
  ttlMinutes: number
  maxAttempts: number
  resendCooldownSeconds: number
}

interface StoredOtp {
  hash: string
  attempts: number
}

export interface OtpSent {
  expiresAt: string
  resendAvailableAt: string
  /** Only set when the mail went to an Ethereal test inbox (development) */
  previewUrl?: string
}

/** 6-digit email verification codes, stored hashed in Redis with a TTL. */
export class OtpService {
  constructor(
    private readonly redis: Redis,
    private readonly mailer: ISystemMailer,
    private readonly crypto: CryptoService,
    private readonly settings: OtpSettings,
  ) {}

  private key(email: string) {
    return `otp:signup:${email}`
  }

  private cooldownKey(email: string) {
    return `otp:cooldown:${email}`
  }

  async send(email: string, name: string): Promise<OtpSent> {
    const cooldownTtl = await this.redis.pttl(this.cooldownKey(email))
    if (cooldownTtl > 0) {
      throw TooManyRequests(`Please wait ${Math.ceil(cooldownTtl / 1000)}s before requesting a new code`)
    }

    const code = crypto.randomInt(0, 1_000_000).toString().padStart(6, '0')
    const ttlSeconds = this.settings.ttlMinutes * 60
    const stored: StoredOtp = { hash: this.crypto.hash(`${email}:${code}`), attempts: 0 }

    await this.redis.set(this.key(email), JSON.stringify(stored), 'EX', ttlSeconds)
    if (this.settings.resendCooldownSeconds > 0) {
      await this.redis.set(this.cooldownKey(email), '1', 'EX', this.settings.resendCooldownSeconds)
    }

    const { previewUrl } = await this.mailer.send(
      email,
      `${code} is your ONB verification code`,
      this.template(name, code),
      `Hi ${name},\n\nYour ONB verification code is ${code}.\nIt expires in ${this.settings.ttlMinutes} minutes.\n\nIf you did not sign up, ignore this email.`,
    )

    const now = Date.now()
    return {
      expiresAt: new Date(now + ttlSeconds * 1000).toISOString(),
      resendAvailableAt: new Date(now + this.settings.resendCooldownSeconds * 1000).toISOString(),
      ...(previewUrl ? { previewUrl } : {}),
    }
  }

  /** Throws if the code is wrong/expired; consumes the code on success. */
  async verify(email: string, code: string): Promise<void> {
    const raw = await this.redis.get(this.key(email))
    if (!raw) throw BadRequest('This code has expired. Request a new one.')

    const stored = JSON.parse(raw) as StoredOtp
    if (stored.attempts >= this.settings.maxAttempts) {
      await this.redis.del(this.key(email))
      throw TooManyRequests('Too many wrong attempts. Request a new code.')
    }

    if (!this.crypto.safeEqual(stored.hash, this.crypto.hash(`${email}:${code}`))) {
      stored.attempts += 1
      await this.redis.set(this.key(email), JSON.stringify(stored), 'KEEPTTL')
      const left = this.settings.maxAttempts - stored.attempts
      throw BadRequest(left > 0 ? `Incorrect code. ${left} attempt(s) left.` : 'Incorrect code.')
    }

    await this.redis.del(this.key(email), this.cooldownKey(email))
  }

  private template(name: string, code: string): string {
    return `
      <div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:auto;padding:24px;color:#15192c">
        <h2 style="margin:0 0 12px">Verify your email</h2>
        <p>Hi ${escapeHtml(name)}, use this code to finish creating your ONB account:</p>
        <p style="font-size:32px;font-weight:700;letter-spacing:8px;margin:24px 0;color:#0aa445">${code}</p>
        <p style="color:#6b7280;font-size:13px">The code expires in ${this.settings.ttlMinutes} minutes.
        If you did not sign up, you can ignore this email.</p>
      </div>`
  }
}
