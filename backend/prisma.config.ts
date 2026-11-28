import 'dotenv/config'
import { defineConfig } from 'prisma/config'

// Used by the Prisma CLI (migrate, generate, studio). The app itself connects in src/db/prisma.ts.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: process.env.DATABASE_URL ?? '',
  },
})
