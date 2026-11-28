import { OAuth2Client } from 'google-auth-library'
import { BadRequest, ServiceUnavailable } from '../utils/errors'

export interface GoogleProfile {
  googleId: string
  email: string
  emailVerified: boolean
  name: string
  avatarUrl: string | null
}

/** Google "Sign in" using the OAuth 2.0 authorization-code flow. */
export class GoogleOAuthService {
  private readonly client: OAuth2Client | null

  constructor(
    private readonly clientId: string | undefined,
    clientSecret: string | undefined,
    redirectUri: string,
  ) {
    this.client =
      clientId && clientSecret ? new OAuth2Client({ clientId, clientSecret, redirectUri }) : null
  }

  get enabled(): boolean {
    return this.client !== null
  }

  private requireClient(): OAuth2Client {
    if (!this.client) throw ServiceUnavailable('Google login is not configured on the server')
    return this.client
  }

  getAuthUrl(state: string): string {
    return this.requireClient().generateAuthUrl({
      access_type: 'online',
      prompt: 'select_account',
      scope: ['openid', 'email', 'profile'],
      state,
    })
  }

  async getProfile(code: string): Promise<GoogleProfile> {
    const client = this.requireClient()
    const { tokens } = await client.getToken(code)
    if (!tokens.id_token) throw BadRequest('Google did not return an id token')

    const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: this.clientId })
    const payload = ticket.getPayload()
    if (!payload?.sub || !payload.email) throw BadRequest('Google account has no email address')

    return {
      googleId: payload.sub,
      email: payload.email.toLowerCase(),
      emailVerified: Boolean(payload.email_verified),
      name: payload.name ?? payload.email.split('@')[0],
      avatarUrl: payload.picture ?? null,
    }
  }
}
