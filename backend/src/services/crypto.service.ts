import crypto from 'node:crypto'

/** AES-256-GCM encryption for secrets we must store (SMTP passwords, Slack webhooks). */
export class CryptoService {
  private readonly key: Buffer

  constructor(hexKey: string) {
    this.key = Buffer.from(hexKey, 'hex')
  }

  encrypt(plain: string): string {
    const iv = crypto.randomBytes(12)
    const cipher = crypto.createCipheriv('aes-256-gcm', this.key, iv)
    const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
    const tag = cipher.getAuthTag()
    return [iv, tag, data].map((b) => b.toString('base64')).join('.')
  }

  decrypt(payload: string): string {
    const [iv, tag, data] = payload.split('.').map((p) => Buffer.from(p, 'base64'))
    const decipher = crypto.createDecipheriv('aes-256-gcm', this.key, iv)
    decipher.setAuthTag(tag)
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8')
  }

  /** SHA-256 hash, e.g. for OTP codes kept in Redis. */
  hash(value: string): string {
    return crypto.createHash('sha256').update(value).digest('hex')
  }

  safeEqual(a: string, b: string): boolean {
    const ab = Buffer.from(a)
    const bb = Buffer.from(b)
    return ab.length === bb.length && crypto.timingSafeEqual(ab, bb)
  }
}
