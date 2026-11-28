import crypto from 'node:crypto'
import type { NextFunction, Request, Response } from 'express'
import rateLimit from 'express-rate-limit'

/** Slows down brute force on login / sign-up / OTP endpoints. */
export const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: { code: 'TOO_MANY_REQUESTS', message: 'Too many attempts, try again in a few minutes.' } },
})

/** HTTP Basic auth for the Bull Board dashboard. */
export function basicAuth(username: string, password: string) {
  const expected = Buffer.from(`${username}:${password}`)
  return (req: Request, res: Response, next: NextFunction) => {
    const header = req.headers.authorization ?? ''
    const given = Buffer.from(header.startsWith('Basic ') ? Buffer.from(header.slice(6), 'base64').toString() : '')
    const ok = given.length === expected.length && crypto.timingSafeEqual(given, expected)
    if (ok) return next()
    res.setHeader('WWW-Authenticate', 'Basic realm="Queues"')
    res.status(401).send('Authentication required')
  }
}
