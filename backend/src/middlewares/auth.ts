import type { NextFunction, Request, Response } from 'express'
import { env } from '../config/env'
import type { TokenService } from '../services/token.service'
import { Unauthorized } from '../utils/errors'

/** Reads the session cookie and puts the user id on `req.userId`. */
export function requireAuth(tokens: TokenService) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const token: string | undefined = req.cookies?.[env.COOKIE_NAME]
    if (!token) return next(Unauthorized())
    req.userId = tokens.verifySession(token)
    next()
  }
}

/** Use inside handlers that sit behind requireAuth. */
export function userIdOf(req: Request): string {
  if (!req.userId) throw Unauthorized()
  return req.userId
}
