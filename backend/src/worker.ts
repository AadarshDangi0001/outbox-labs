import { logger } from './config/logger'
import { createContainer } from './container'
import { startWorkers } from './workers'

/** Standalone worker process (run several of these to scale sending). */
async function main() {
  const container = createContainer()
  await container.search.init()
  const workers = await startWorkers(container)

  const shutdown = async (signal: string) => {
    logger.info(`${signal} received – closing workers`)
    await workers.close()
    await container.close()
    process.exit(0)
  }
  process.on('SIGINT', () => void shutdown('SIGINT'))
  process.on('SIGTERM', () => void shutdown('SIGTERM'))
}

main().catch((err: unknown) => {
  logger.fatal({ err }, 'Failed to start worker')
  process.exit(1)
})
