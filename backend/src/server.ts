import { createApp } from './app'
import { env } from './config/env'
import { logger } from './config/logger'
import { createContainer } from './container'
import { startWorkers } from './workers'

/** API entry point. Also runs the workers in-process when START_WORKER_WITH_API=true. */
async function main() {
  const container = createContainer()
  await container.search.init()

  const workers = env.START_WORKER_WITH_API ? await startWorkers(container) : null

  const server = createApp(container).listen(env.PORT, () => {
    logger.info(`🚀 API ready on ${env.APP_URL} (frontend: ${env.FRONTEND_URL})`)
    logger.info(`📊 Bull Board on ${env.APP_URL}/admin/queues`)
  })

  // graceful shutdown: stop taking requests, let active jobs finish, close connections
  let stopping = false
  const shutdown = async (signal: string) => {
    if (stopping) return
    stopping = true
    logger.info(`${signal} received – shutting down`)
    server.close()
    await workers?.close()
    await container.close()
    process.exit(0)
  }
  process.on('SIGINT', () => void shutdown('SIGINT'))
  process.on('SIGTERM', () => void shutdown('SIGTERM'))
}

main().catch((err: unknown) => {
  logger.fatal({ err }, 'Failed to start API')
  process.exit(1)
})
