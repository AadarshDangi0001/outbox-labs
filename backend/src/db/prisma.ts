import { PrismaPg } from '@prisma/adapter-pg'
import { env } from '../config/env'
import { PrismaClient, type Prisma } from '../generated/prisma/client'

/**
 * Single Prisma client for the whole process (node-postgres driver adapter).
 * The session time zone is pinned to UTC: the adapter exchanges timestamps without an
 * offset, so a database/server in another zone (e.g. IST) would otherwise shift them.
 */
export const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: env.DATABASE_URL, max: 10, options: '-c timezone=UTC' }),
})

/** Anything that can run queries: the client itself or a transaction (`prisma.$transaction(tx => …)`). */
export type Db = PrismaClient | Prisma.TransactionClient
