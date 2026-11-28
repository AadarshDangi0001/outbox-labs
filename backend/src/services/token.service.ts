import jwt from 'jsonwebtoken'
import { Unauthorized } from '../utils/errors'

type Purpose = 'session' | 'oauth-state'

interface Claims {
  sub: string
  purpose: Purpose
  data?: Record<string, string>
}

/** Signs and verifies JWTs: session cookies and short-lived OAuth "state" values. */
export class TokenService {
  constructor(
    private readonly secret: string,
    private readonly sessionDays: number,
  ) {}

  get sessionMaxAgeMs(): number {
    return this.sessionDays * 24 * 60 * 60 * 1000
  }

  createSession(userId: string): string {
    return this.sign({ sub: userId, purpose: 'session' }, `${this.sessionDays}d`)
  }

  verifySession(token: string): string {
    return this.verify(token, 'session').sub
  }

  /** State for OAuth redirects – carries who started the flow and expires quickly. */
  createState(subject: string, data: Record<string, string> = {}): string {
    return this.sign({ sub: subject, purpose: 'oauth-state', data }, '10m')
  }

  verifyState(token: string): Claims {
    return this.verify(token, 'oauth-state')
  }

  private sign(claims: Claims, expiresIn: `${number}d` | `${number}m`): string {
    return jwt.sign(claims, this.secret, { expiresIn })
  }

  private verify(token: string, purpose: Purpose): Claims {
    try {
      const claims = jwt.verify(token, this.secret) as Claims
      if (claims.purpose !== purpose) throw new Error('wrong token purpose')
      return claims
    } catch {
      throw Unauthorized('Your session has expired, please sign in again')
    }
  }
}
