import type { Logger } from '../config/logger'
import type { ISlackDao } from '../interfaces/dao'
import type { SlackStatusDto } from '../interfaces/dto'
import type { INotifier } from '../interfaces/services'
import { BadRequest, NotFound, ServiceUnavailable } from '../utils/errors'
import type { CryptoService } from './crypto.service'
import type { TokenService } from './token.service'

interface SlackSettings {
  clientId?: string
  clientSecret?: string
  redirectUri: string
}

interface OAuthAccessResponse {
  ok: boolean
  error?: string
  access_token?: string
  team?: { id: string; name: string }
  incoming_webhook?: { url: string; channel: string; channel_id: string }
}

/**
 * "Connect Slack" (OAuth v2 with the incoming-webhook scope) and posting alerts to
 * the channel the user picked. Users without Slack are simply skipped.
 */
export class SlackService implements INotifier {
  constructor(
    private readonly settings: SlackSettings,
    private readonly slackDao: ISlackDao,
    private readonly crypto: CryptoService,
    private readonly tokens: TokenService,
    private readonly logger: Logger,
  ) {}

  get configured(): boolean {
    return Boolean(this.settings.clientId && this.settings.clientSecret)
  }

  async status(userId: string): Promise<SlackStatusDto> {
    const integration = await this.slackDao.findByUser(userId)
    return {
      configured: this.configured,
      connected: Boolean(integration),
      teamName: integration?.teamName,
      channelName: integration?.channelName ?? undefined,
    }
  }

  getConnectUrl(userId: string): string {
    if (!this.configured) throw ServiceUnavailable('Slack is not configured on the server')
    const params = new URLSearchParams({
      client_id: this.settings.clientId ?? '',
      scope: 'incoming-webhook',
      redirect_uri: this.settings.redirectUri,
      // signed state = CSRF protection + tells us which user is connecting
      state: this.tokens.createState(userId, { flow: 'slack' }),
    })
    return `https://slack.com/oauth/v2/authorize?${params}`
  }

  /** Exchanges the OAuth code and stores the webhook. Returns the connected user id. */
  async handleCallback(code: string, state: string): Promise<string> {
    const claims = this.tokens.verifyState(state)
    if (claims.data?.flow !== 'slack') throw BadRequest('Invalid OAuth state')

    const res = await fetch('https://slack.com/api/oauth.v2.access', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: this.settings.clientId ?? '',
        client_secret: this.settings.clientSecret ?? '',
        redirect_uri: this.settings.redirectUri,
      }),
    })
    const data = (await res.json()) as OAuthAccessResponse
    if (!data.ok || !data.incoming_webhook || !data.team) {
      throw BadRequest(`Slack connection failed: ${data.error ?? 'missing webhook'}`)
    }

    await this.slackDao.upsert({
      userId: claims.sub,
      teamId: data.team.id,
      teamName: data.team.name,
      channelId: data.incoming_webhook.channel_id,
      channelName: data.incoming_webhook.channel,
      webhookUrlEncrypted: this.crypto.encrypt(data.incoming_webhook.url),
      accessTokenEncrypted: data.access_token ? this.crypto.encrypt(data.access_token) : null,
    })
    await this.notify(claims.sub, '✅ ONB Email Scheduler is connected. Rate-limit alerts will appear here.')
    return claims.sub
  }

  async disconnect(userId: string): Promise<void> {
    await this.slackDao.delete(userId)
  }

  async sendTest(userId: string): Promise<void> {
    const sent = await this.notify(userId, '👋 Test message from ONB Email Scheduler.')
    if (!sent) throw NotFound('Slack connection')
  }

  /** Posts to the user's Slack channel. Returns false (no error) when not connected. */
  async notify(userId: string, text: string): Promise<boolean> {
    const integration = await this.slackDao.findByUser(userId)
    if (!integration) return false

    const res = await fetch(this.crypto.decrypt(integration.webhookUrlEncrypted), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    })
    if (res.status === 404 || res.status === 403) {
      // webhook revoked in Slack → forget it so we stop trying
      this.logger.warn({ userId }, 'Slack webhook revoked, removing integration')
      await this.slackDao.delete(userId)
      return false
    }
    if (!res.ok) throw new Error(`Slack webhook responded ${res.status}`)
    return true
  }
}
