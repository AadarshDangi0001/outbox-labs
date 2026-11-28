import { env } from '../config/env'

/** Error thrown for any non-2xx API response. `code` comes from the backend (e.g. EMAIL_NOT_VERIFIED). */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details?: Record<string, string>

  constructor(message: string, status: number, code: string, details?: Record<string, string>) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

interface ErrorBody {
  error?: { code?: string; message?: string; details?: Record<string, string> }
}

/** fetch wrapper: JSON by default, sends the session cookie, throws ApiError on failure. */
export async function http<T>(path: string, init: RequestInit = {}): Promise<T> {
  const isForm = init.body instanceof FormData
  let res: Response
  try {
    res = await fetch(`${env.apiBaseUrl}${path}`, {
      credentials: 'include',
      ...init,
      headers: {
        ...(isForm || !init.body ? {} : { 'Content-Type': 'application/json' }),
        ...init.headers,
      },
    })
  } catch {
    throw new ApiError('Cannot reach the server. Is the backend running?', 0, 'NETWORK_ERROR')
  }

  if (!res.ok) {
    let body: ErrorBody = {}
    try {
      body = (await res.json()) as ErrorBody
    } catch {
      /* non-JSON error */
    }
    throw new ApiError(
      body.error?.message ?? `Request failed (${res.status})`,
      res.status,
      body.error?.code ?? 'UNKNOWN',
      body.error?.details,
    )
  }

  return (res.status === 204 ? undefined : await res.json()) as T
}

export const api = {
  get: <T>(path: string) => http<T>(path),
  post: <T>(path: string, body?: unknown) =>
    http<T>(path, { method: 'POST', body: body instanceof FormData ? body : JSON.stringify(body ?? {}) }),
  delete: <T>(path: string) => http<T>(path, { method: 'DELETE' }),
}
