import nodemailer, { type Transporter } from 'nodemailer'
import type { Logger } from '../config/logger'
import type { ISenderDao } from '../interfaces/dao'
import type { SenderDto } from '../interfaces/dto'
import type { Sender } from '../interfaces/models'
import { NotFound } from '../utils/errors'
import type { CryptoService } from './crypto.service'

export interface OutgoingMail {
  to: string
  subject: string
  html: string
  text: string
  messageId: string
  attachments: { filename: string; path: string; contentType: string }[]
}

export const toSenderDto = (s: Sender): SenderDto => ({ id: s.id, name: s.name, email: s.email })

/**
 * Manages the SMTP accounts emails are sent from. New senders are Ethereal test
 * accounts (fake SMTP – mails are captured, never delivered) as required by the brief.
 */
export class SenderService {
  /** One pooled SMTP connection per sender, reused across jobs */
  private readonly transports = new Map<string, Transporter>()

  constructor(
    private readonly senders: ISenderDao,
    private readonly crypto: CryptoService,
    private readonly logger: Logger,
  ) {}

  async list(userId: string, defaultName: string): Promise<Sender[]> {
    const list = await this.senders.listByUser(userId)
    if (list.length > 0) return list
    // first visit: give the user a ready-to-use sender
    return [await this.createEthereal(userId, defaultName)]
  }

  async createEthereal(userId: string, name: string): Promise<Sender> {
    const account = await nodemailer.createTestAccount()
    this.logger.info({ userId, email: account.user }, 'Created Ethereal sender account')
    return this.senders.create({
      userId,
      name,
      email: account.user,
      smtpHost: account.smtp.host,
      smtpPort: account.smtp.port,
      smtpSecure: account.smtp.secure,
      smtpUser: account.user,
      smtpPassEncrypted: this.crypto.encrypt(account.pass),
    })
  }

  async getOwned(senderId: string, userId: string): Promise<Sender> {
    const sender = await this.senders.findById(senderId)
    if (!sender || sender.userId !== userId) throw NotFound('Sender')
    return sender
  }

  /** Sends one email through the sender's SMTP account. */
  async send(senderId: string, mail: OutgoingMail): Promise<{ messageId: string; previewUrl: string | null }> {
    const sender = await this.senders.findById(senderId)
    if (!sender) throw NotFound('Sender')

    const transport = this.getTransport(sender)
    const info = await transport.sendMail({
      from: { name: sender.name, address: sender.email },
      to: mail.to,
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
      messageId: mail.messageId,
      attachments: mail.attachments,
    })
    const previewUrl = nodemailer.getTestMessageUrl(info) || null
    return { messageId: info.messageId ?? mail.messageId, previewUrl }
  }

  private getTransport(sender: Sender): Transporter {
    const cached = this.transports.get(sender.id)
    if (cached) return cached
    const transport = nodemailer.createTransport({
      pool: true,
      maxConnections: 2,
      host: sender.smtpHost,
      port: sender.smtpPort,
      secure: sender.smtpSecure,
      auth: { user: sender.smtpUser, pass: this.crypto.decrypt(sender.smtpPassEncrypted) },
    })
    this.transports.set(sender.id, transport)
    return transport
  }

  closeAll(): void {
    for (const t of this.transports.values()) t.close()
    this.transports.clear()
  }
}
