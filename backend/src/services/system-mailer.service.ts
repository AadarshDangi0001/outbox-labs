import nodemailer, { type Transporter } from 'nodemailer'
import type { Logger } from '../config/logger'
import type { ISystemMailer } from '../interfaces/services'

interface SmtpSettings {
  host?: string
  port: number
  secure: boolean
  user?: string
  pass?: string
  from: string
}

/**
 * Sends system emails (sign-up OTP). Uses the SMTP account from .env (for example a
 * Gmail App Password). If none is configured, an Ethereal inbox is created
 * automatically and the preview link is logged, so local development needs no setup.
 */
export class SystemMailer implements ISystemMailer {
  private transporter: Transporter | null = null
  private isEthereal = false

  constructor(
    private readonly smtp: SmtpSettings,
    private readonly logger: Logger,
  ) {}

  private async getTransporter(): Promise<Transporter> {
    if (this.transporter) return this.transporter

    if (this.smtp.host) {
      this.transporter = nodemailer.createTransport({
        host: this.smtp.host,
        port: this.smtp.port,
        secure: this.smtp.secure,
        auth: this.smtp.user ? { user: this.smtp.user, pass: this.smtp.pass } : undefined,
      })
    } else {
      const account = await nodemailer.createTestAccount()
      this.isEthereal = true
      this.logger.warn(
        { user: account.user },
        'SMTP_HOST not set – OTP emails go to an Ethereal test inbox (see preview links in logs)',
      )
      this.transporter = nodemailer.createTransport({
        host: account.smtp.host,
        port: account.smtp.port,
        secure: account.smtp.secure,
        auth: { user: account.user, pass: account.pass },
      })
    }
    return this.transporter
  }

  async send(to: string, subject: string, html: string, text: string) {
    const transporter = await this.getTransporter()
    const info = await transporter.sendMail({ from: this.smtp.from, to, subject, html, text })
    const previewUrl = this.isEthereal ? nodemailer.getTestMessageUrl(info) || null : null
    if (previewUrl) this.logger.info({ to, previewUrl }, '📬 System email preview')
    return { previewUrl }
  }
}
