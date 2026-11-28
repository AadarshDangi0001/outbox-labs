import type { Request, Response } from 'express'
import { env } from '../config/env'
import { logger } from '../config/logger'
import { userIdOf } from '../middlewares/auth'
import type { SlackService } from '../services/slack.service'
import { AppError } from '../utils/errors'
import { oauthCallbackSchema, parse } from '../validators'

export class SlackController {
  constructor(private readonly slack: SlackService) {}

  status = async (req: Request, res: Response) => {
    res.json(await this.slack.status(userIdOf(req)))
  }

  /** Returns the Slack authorize URL; the frontend navigates to it. */
  connect = (req: Request, res: Response) => {
    res.json({ url: this.slack.getConnectUrl(userIdOf(req)) })
  }

  /** Slack redirects here after the user approves (no session cookie needed – state is signed). */
  callback = async (req: Request, res: Response) => {
    const back = (params: Record<string, string>) =>
      res.redirect(`${env.FRONTEND_URL}/scheduled?${new URLSearchParams(params)}`)
    try {
      const { code, state, error } = parse(oauthCallbackSchema, req.query)
      if (error || !code || !state) return back({ slack: 'error', message: 'Slack connection was cancelled' })
      await this.slack.handleCallback(code, state)
      back({ slack: 'connected' })
    } catch (err) {
      logger.warn({ err }, 'Slack OAuth failed')
      back({ slack: 'error', message: err instanceof AppError ? err.message : 'Slack connection failed' })
    }
  }

  disconnect = async (req: Request, res: Response) => {
    await this.slack.disconnect(userIdOf(req))
    res.status(204).end()
  }

  test = async (req: Request, res: Response) => {
    await this.slack.sendTest(userIdOf(req))
    res.json({ ok: true })
  }
}
