import bcrypt from 'bcryptjs'
import type { IUserDao } from '../interfaces/dao'
import type { UserDto } from '../interfaces/dto'
import type { User } from '../interfaces/models'
import { AppError, BadRequest, Conflict, Unauthorized } from '../utils/errors'
import type { GoogleProfile } from './google-oauth.service'
import type { OtpSent, OtpService } from './otp.service'

const BCRYPT_ROUNDS = 12

export function toUserDto(user: User): UserDto {
  const fallbackAvatar = `https://ui-avatars.com/api/?background=e5f6eb&color=0aa445&name=${encodeURIComponent(user.name)}`
  return { id: user.id, name: user.name, email: user.email, avatarUrl: user.avatarUrl ?? fallbackAvatar }
}

/** Sign-up (with email OTP), login, Google login and "who am I". */
export class AuthService {
  constructor(
    private readonly users: IUserDao,
    private readonly otp: OtpService,
  ) {}

  /** Creates (or refreshes) an unverified account and e-mails a verification code. */
  async signup(name: string, email: string, password: string): Promise<OtpSent> {
    const existing = await this.users.findByEmail(email)
    if (existing?.emailVerified) throw Conflict('An account with this email already exists. Please log in.')

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS)
    if (existing) await this.users.updatePendingSignup(existing.id, name, passwordHash)
    else await this.users.create({ name, email, passwordHash, emailVerified: false })

    return this.otp.send(email, name)
  }

  async resendOtp(email: string): Promise<OtpSent> {
    const user = await this.users.findByEmail(email)
    if (!user) throw BadRequest('No sign-up found for this email')
    if (user.emailVerified) throw Conflict('This email is already verified. Please log in.')
    return this.otp.send(email, user.name)
  }

  async verifyEmail(email: string, code: string): Promise<User> {
    const user = await this.users.findByEmail(email)
    if (!user) throw BadRequest('No sign-up found for this email')
    if (user.emailVerified) return user
    await this.otp.verify(email, code)
    return this.users.markEmailVerified(user.id)
  }

  async login(email: string, password: string): Promise<User> {
    const user = await this.users.findByEmail(email)
    const valid = user?.passwordHash ? await bcrypt.compare(password, user.passwordHash) : false
    if (!user || !valid) {
      if (user && !user.passwordHash) throw Unauthorized('This account uses Google sign-in. Continue with Google.')
      throw Unauthorized('Incorrect email or password')
    }
    if (!user.emailVerified) {
      // send a fresh code so the user can finish verification right away
      await this.otp.send(email, user.name).catch(() => undefined)
      throw new AppError(403, 'EMAIL_NOT_VERIFIED', 'Please verify your email. We sent you a new code.')
    }
    return user
  }

  async loginWithGoogle(profile: GoogleProfile): Promise<User> {
    const byGoogle = await this.users.findByGoogleId(profile.googleId)
    if (byGoogle) return byGoogle

    const byEmail = await this.users.findByEmail(profile.email)
    if (byEmail) return this.users.linkGoogle(byEmail.id, profile.googleId, profile.avatarUrl)

    return this.users.create({
      name: profile.name,
      email: profile.email,
      googleId: profile.googleId,
      avatarUrl: profile.avatarUrl,
      emailVerified: profile.emailVerified,
    })
  }

  async getUser(id: string): Promise<User> {
    const user = await this.users.findById(id)
    if (!user) throw Unauthorized()
    return user
  }
}
