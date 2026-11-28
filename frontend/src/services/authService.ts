import { env } from '../config/env'
import type { OtpSent, User } from '../types'
import { ApiError, api } from './http'

export async function getCurrentUser(): Promise<User | null> {
  try {
    return await api.get<User>('/auth/me')
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return null
    throw err
  }
}

/** Full-page redirect: the backend runs the Google OAuth flow and sends the user back. */
export function startGoogleLogin(): void {
  window.location.href = `${env.apiBaseUrl}/auth/google`
}

export const loginWithEmail = (email: string, password: string) =>
  api.post<User>('/auth/login', { email, password })

export const signup = (name: string, email: string, password: string) =>
  api.post<OtpSent>('/auth/signup', { name, email, password })

export const verifyEmail = (email: string, code: string) =>
  api.post<User>('/auth/verify-email', { email, code })

export const resendOtp = (email: string) => api.post<OtpSent>('/auth/resend-otp', { email })

export const logout = () => api.post<void>('/auth/logout')
