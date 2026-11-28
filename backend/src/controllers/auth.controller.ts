import crypto from 'node:crypto'
import type { CookieOptions, Request, Response } from 'express'
import { env } from '../config/env'
import { logger } from '../config/logger'
import { userIdOf } from '../middlewares/auth'
import { toUserDto, type AuthService } from '../services/auth.service'
import type { GoogleOAuthService } from '../services/google-oauth.service'
import type { OtpSent } from '../services/otp.service'
import type { TokenService } from '../services/token.service'
import { AppError } from '../utils/errors'
import {
  loginSchema,
  oauthCallbackSchema,
  parse,
  resendOtpSchema,
  signupSchema,
  verifyEmailSchema,
} from '../validators'

const OAUTH_NONCE_COOKIE = 'onb_oauth_nonce'

export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly google: GoogleOAuthService,
    private readonly tokens: TokenService,
  ) {}

  private cookieOptions(maxAge?: number): CookieOptions {
    return { httpOnly: true, secure: env.COOKIE_SECURE, sameSite: 'lax', path: '/', maxAge }
  }

  private startSession(res: Response, userId: string) {
    res.cookie(env.COOKIE_NAME, this.tokens.createSession(userId), this.cookieOptions(this.tokens.sessionMaxAgeMs))
  }

  /** The Ethereal preview link is a development helper – never expose it in production. */
  private otpResponse(email: string, sent: OtpSent) {
    const { previewUrl, ...rest } = sent
    return { email, ...rest, ...(env.isProduction || !previewUrl ? {} : { devPreviewUrl: previewUrl }) }
  }

  signup = async (req: Request, res: Response) => {
    const { name, email, password } = parse(signupSchema, req.body)
    const sent = await this.auth.signup(name, email, password)
    res.status(201).json(this.otpResponse(email, sent))
  }

  resendOtp = async (req: Request, res: Response) => {
    const { email } = parse(resendOtpSchema, req.body)
    res.json(this.otpResponse(email, await this.auth.resendOtp(email)))
  }

  verifyEmail = async (req: Request, res: Response) => {
    const { email, code } = parse(verifyEmailSchema, req.body)
    const user = await this.auth.verifyEmail(email, code)
    this.startSession(res, user.id)
    res.json(toUserDto(user))
  }

  login = async (req: Request, res: Response) => {
    const { email, password } = parse(loginSchema, req.body)
    const user = await this.auth.login(email, password)
    this.startSession(res, user.id)
    res.json(toUserDto(user))
  }

  me = async (req: Request, res: Response) => {
    res.json(toUserDto(await this.auth.getUser(userIdOf(req))))
  }

  logout = (_req: Request, res: Response) => {
    res.clearCookie(env.COOKIE_NAME, this.cookieOptions())
    res.status(204).end()
  }

  /** Step 1 of Google login: redirect to Google's consent screen. */
  googleStart = (_req: Request, res: Response) => {
    if (!this.google.enabled) {
      return res.redirect(`${env.FRONTEND_URL}/login?error=${encodeURIComponent('Google login is not configured')}`)
    }
    const nonce = crypto.randomBytes(16).toString('hex')
    res.cookie(OAUTH_NONCE_COOKIE, nonce, this.cookieOptions(10 * 60 * 1000))
    res.redirect(this.google.getAuthUrl(this.tokens.createState('google', { nonce })))
  }

  /** Step 2: Google redirects back here with ?code&state. */
  googleCallback = async (req: Request, res: Response) => {
    const fail = (message: string) =>
      res.redirect(`${env.FRONTEND_URL}/login?error=${encodeURIComponent(message)}`)

    try {
      const { code, state, error } = parse(oauthCallbackSchema, req.query)
      if (error || !code || !state) return fail('Google sign-in was cancelled')

      const claims = this.tokens.verifyState(state)
      const nonce: string | undefined = req.cookies?.[OAUTH_NONCE_COOKIE]
      res.clearCookie(OAUTH_NONCE_COOKIE, this.cookieOptions())
      if (!nonce || claims.data?.nonce !== nonce) return fail('Login session expired, please try again')

      const user = await this.auth.loginWithGoogle(await this.google.getProfile(code))
      this.startSession(res, user.id)
      res.redirect(`${env.FRONTEND_URL}/scheduled`)
    } catch (err) {
      logger.warn({ err }, 'Google login failed')
      fail(err instanceof AppError ? err.message : 'Google sign-in failed')
    }
  }
}
