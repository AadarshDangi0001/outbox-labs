import { createBullBoard } from '@bull-board/api'
import { BullMQAdapter } from '@bull-board/api/bullMQAdapter'
import { ExpressAdapter } from '@bull-board/express'
import type { Router } from 'express'
import type { EmailQueue, NotificationQueue } from './queues'

export const BULL_BOARD_PATH = '/admin/queues'

/** Live dashboard for the BullMQ queues (protected by basic auth in app.ts). */
export function createBullBoardRouter(emailQueue: EmailQueue, notificationQueue: NotificationQueue): Router {
  const serverAdapter = new ExpressAdapter()
  serverAdapter.setBasePath(BULL_BOARD_PATH)
  createBullBoard({
    queues: [new BullMQAdapter(emailQueue), new BullMQAdapter(notificationQueue)],
    serverAdapter,
    options: { uiConfig: { boardTitle: 'ONB Queues' } },
  })
  return serverAdapter.getRouter() as Router
}
