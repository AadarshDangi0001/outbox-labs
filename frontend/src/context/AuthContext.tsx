import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import * as authService from '../services/authService'
import type { OtpSent, User } from '../types'

interface AuthContextValue {
  user: User | null
  initializing: boolean
  loginWithGoogle: () => void
  loginWithEmail: (email: string, password: string) => Promise<void>
  signup: (name: string, email: string, password: string) => Promise<OtpSent>
  verifyEmail: (email: string, code: string) => Promise<void>
  resendOtp: (email: string) => Promise<OtpSent>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [initializing, setInitializing] = useState(true)

  // restore the session from the httpOnly cookie
  useEffect(() => {
    authService
      .getCurrentUser()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setInitializing(false))
  }, [])

  const loginWithEmail = useCallback(async (email: string, password: string) => {
    setUser(await authService.loginWithEmail(email, password))
  }, [])

  const verifyEmail = useCallback(async (email: string, code: string) => {
    setUser(await authService.verifyEmail(email, code))
  }, [])

  const logout = useCallback(async () => {
    await authService.logout().catch(() => undefined)
    setUser(null)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      initializing,
      loginWithGoogle: authService.startGoogleLogin,
      loginWithEmail,
      signup: authService.signup,
      verifyEmail,
      resendOtp: authService.resendOtp,
      logout,
    }),
    [user, initializing, loginWithEmail, verifyEmail, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
