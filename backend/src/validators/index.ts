import { z, type ZodType } from 'zod'
import { BadRequest } from '../utils/errors'

/** Parses input with a zod schema, turning problems into a 400 with field messages. */
export function parse<T>(schema: ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data)
  if (!result.success) {
    const fields: Record<string, string> = {}
    for (const issue of result.error.issues) fields[issue.path.join('.') || 'value'] ??= issue.message
    throw BadRequest(Object.values(fields)[0] ?? 'Invalid request', fields)
  }
  return result.data
}

const email = z.email('Enter a valid email address').trim().toLowerCase()

/* ---------- auth ---------- */

export const signupSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email,
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Za-z]/, 'Password must contain a letter')
    .regex(/\d/, 'Password must contain a number'),
})

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password'),
})

export const verifyEmailSchema = z.object({
  email,
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code'),
})

export const resendOtpSchema = z.object({ email })

/* ---------- emails ---------- */

export const folderSchema = z.enum(['scheduled', 'sent'])

export const listEmailsSchema = z.object({
  search: z.string().trim().max(200).optional(),
  filter: z.enum(['all', 'starred', 'sent', 'failed']).default('all'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(30),
})

export const idParamSchema = z.object({ id: z.uuid('Invalid id') })

/** Compose form – sent as multipart/form-data, so every field arrives as a string. */
export const scheduleSchema = z.object({
  senderId: z.uuid('Choose a sender'),
  recipients: z
    .string()
    .transform((v, ctx) => {
      try {
        return JSON.parse(v) as unknown
      } catch {
        ctx.addIssue({ code: 'custom', message: 'recipients must be a JSON array' })
        return z.NEVER
      }
    })
    .pipe(z.array(email).min(1, 'Add at least one recipient').max(10_000, 'Max 10,000 recipients')),
  subject: z.string().trim().min(1, 'Subject is required').max(300),
  body: z.string().min(1, 'Message is required').max(200_000),
  startTime: z.iso.datetime({ offset: true, message: 'startTime must be an ISO date' }).transform((v) => new Date(v)),
  delayBetweenEmails: z.coerce.number().int().min(0).max(3600, 'Delay can be at most 3600 seconds'),
  hourlyLimit: z.coerce.number().int().min(1, 'Hourly limit must be at least 1').max(10_000),
})

/* ---------- senders ---------- */

export const createSenderSchema = z.object({
  name: z.string().trim().min(2).max(80),
})

/* ---------- oauth callbacks ---------- */

export const oauthCallbackSchema = z.object({
  code: z.string().min(1).optional(),
  state: z.string().min(1).optional(),
  error: z.string().optional(),
})
