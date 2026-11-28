import cookieParser from 'cookie-parser'
import cors from 'cors'
import express, { type Express } from 'express'
import helmet from 'helmet'
import { pinoHttp } from 'pino-http'
import { env } from './config/env'
import { logger } from './config/logger'
import type { Container } from './container'
import { errorHandler, notFound } from './middlewares/error-handler'
import { basicAuth } from './middlewares/security'
import { BULL_BOARD_PATH, createBullBoardRouter } from './queues/bull-board'
import { buildApiRouter } from './routes'

export function createApp(c: Container): Express {
  const app = express()

  app.set('trust proxy', 1)
  app.disable('x-powered-by')

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }))
  app.use(cors({ origin: env.FRONTEND_URL, credentials: true }))
  app.use(express.json({ limit: '1mb' }))
  app.use(express.urlencoded({ extended: false }))
  app.use(cookieParser())
  app.use(
    pinoHttp({
      logger,
      autoLogging: { ignore: (req) => req.url?.startsWith('/api/health') ?? false },
      customLogLevel: (_req, res, err) => (err || res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info'),
    }),
  )

  app.get('/', (_req, res) => {
    res.json({ name: 'ONB Email Scheduler API', docs: '/api/health', queues: BULL_BOARD_PATH })
  })
  app.use(
    BULL_BOARD_PATH,
    basicAuth(env.BULL_BOARD_USERNAME, env.BULL_BOARD_PASSWORD),
    createBullBoardRouter(c.emailQueue, c.notificationQueue),
  )
  app.use('/api', buildApiRouter(c))

  app.use(notFound)
  app.use(errorHandler)
  return app
}
