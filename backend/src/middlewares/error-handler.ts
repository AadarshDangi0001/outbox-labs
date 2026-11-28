import type { NextFunction, Request, Response } from 'express'
import { MulterError } from 'multer'
import { logger } from '../config/logger'
import { AppError } from '../utils/errors'

interface ErrorBody {
  error: { code: string; message: string; details?: unknown }
}

/** Last middleware: every thrown error becomes a consistent JSON response. */
export function errorHandler(err: unknown, req: Request, res: Response<ErrorBody>, _next: NextFunction) {
  if (err instanceof AppError) {
    return res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } })
  }

  if (err instanceof MulterError) {
    const message = err.code === 'LIMIT_FILE_SIZE' ? 'File is too large' : err.message
    return res.status(400).json({ error: { code: 'UPLOAD_ERROR', message } })
  }

  if (err instanceof SyntaxError && 'body' in err) {
    return res.status(400).json({ error: { code: 'BAD_JSON', message: 'Request body is not valid JSON' } })
  }

  logger.error({ err, path: req.path }, 'Unhandled error')
  return res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong. Please try again.' } })
}

export function notFound(req: Request, res: Response<ErrorBody>) {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: `Route ${req.method} ${req.path} not found` } })
}
