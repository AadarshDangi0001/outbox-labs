/** Error with an HTTP status and a stable machine-readable code for the frontend. */
export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message)
    this.name = 'AppError'
  }
}

export const BadRequest = (message: string, details?: unknown) =>
  new AppError(400, 'BAD_REQUEST', message, details)
export const Unauthorized = (message = 'Please sign in to continue') =>
  new AppError(401, 'UNAUTHORIZED', message)
export const Forbidden = (message: string, code = 'FORBIDDEN') => new AppError(403, code, message)
export const NotFound = (what = 'Resource') => new AppError(404, 'NOT_FOUND', `${what} not found`)
export const Conflict = (message: string) => new AppError(409, 'CONFLICT', message)
export const TooManyRequests = (message: string) => new AppError(429, 'TOO_MANY_REQUESTS', message)
export const ServiceUnavailable = (message: string) =>
  new AppError(503, 'SERVICE_UNAVAILABLE', message)
