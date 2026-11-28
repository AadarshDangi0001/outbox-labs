import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { getCounts } from '../services/emailService'
import { useAuth } from './AuthContext'
import type { MailboxCounts } from '../types'

interface MailboxContextValue {
  counts: MailboxCounts | null
  refreshCounts: () => Promise<void>
}

const MailboxContext = createContext<MailboxContextValue | null>(null)

/** Shares the Scheduled / Sent counts between the sidebar and the pages. */
export function MailboxProvider({ children }: { children: ReactNode }) {
  const [counts, setCounts] = useState<MailboxCounts | null>(null)

  const refreshCounts = useCallback(async () => {
    try {
      setCounts(await getCounts())
    } catch {
      /* counts are decorative; keep the last value */
    }
  }, [])

  // load counts for whoever is signed in (and forget them on logout)
  const userId = useAuth().user?.id
  useEffect(() => {
    if (!userId) return
    let active = true
    getCounts()
      .then((c) => active && setCounts(c))
      .catch(() => {})
    return () => {
      active = false
      setCounts(null)
    }
  }, [userId])

  const value = useMemo(() => ({ counts, refreshCounts }), [counts, refreshCounts])
  return <MailboxContext.Provider value={value}>{children}</MailboxContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useMailbox(): MailboxContextValue {
  const ctx = useContext(MailboxContext)
  if (!ctx) throw new Error('useMailbox must be used inside <MailboxProvider>')
  return ctx
}
