import type { Db } from '../db/prisma'
import type { CreateUserInput, IUserDao } from '../interfaces/dao'

export class UserDao implements IUserDao {
  constructor(private readonly db: Db) {}

  findById(id: string) {
    return this.db.user.findUnique({ where: { id } })
  }

  findByEmail(email: string) {
    return this.db.user.findUnique({ where: { email: email.toLowerCase() } })
  }

  findByGoogleId(googleId: string) {
    return this.db.user.findUnique({ where: { googleId } })
  }

  create(input: CreateUserInput) {
    return this.db.user.create({
      data: {
        name: input.name,
        email: input.email.toLowerCase(),
        passwordHash: input.passwordHash ?? null,
        googleId: input.googleId ?? null,
        avatarUrl: input.avatarUrl ?? null,
        emailVerified: input.emailVerified,
      },
    })
  }

  updatePendingSignup(id: string, name: string, passwordHash: string) {
    return this.db.user.update({ where: { id }, data: { name, passwordHash } })
  }

  markEmailVerified(id: string) {
    return this.db.user.update({ where: { id }, data: { emailVerified: true } })
  }

  async linkGoogle(id: string, googleId: string, avatarUrl: string | null) {
    const user = await this.db.user.findUniqueOrThrow({ where: { id } })
    return this.db.user.update({
      where: { id },
      // keep an avatar the user already has; Google verified the email
      data: { googleId, avatarUrl: user.avatarUrl ?? avatarUrl, emailVerified: true },
    })
  }
}
