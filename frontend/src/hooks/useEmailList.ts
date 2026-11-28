import { useCallback, useEffect, useRef, useState } from 'react'
import { getEmails } from '../services/emailService'
import type { Email, EmailFilter, MailboxFolder } from '../types'

interface State {
  items: Email[]
  total: number
  page: number
  hasMore: boolean
  loading: boolean
  loadingMore: boolean
  error: string | null
}

const initial: State = {
  items: [],
  total: 0,
  page: 1,
  hasMore: false,
  loading: true,
  loadingMore: false,
  error: null,
}

/** Paginated email list with search + filter, ready to swap to the real API. */
export function useEmailList(folder: MailboxFolder, search: string, filter: EmailFilter) {
  const [state, setState] = useState<State>(initial)
  const requestId = useRef(0)

  const load = useCallback(
    async (page: number) => {
      const id = ++requestId.current
      setState((s) =>
        page === 1 ? { ...s, loading: true, error: null } : { ...s, loadingMore: true, error: null },
      )
      try {
        const res = await getEmails({ folder, search, filter, page })
        if (id !== requestId.current) return // a newer request won
        setState((s) => ({
          items: page === 1 ? res.items : [...s.items, ...res.items],
          total: res.total,
          page: res.page,
          hasMore: res.hasMore,
          loading: false,
          loadingMore: false,
          error: null,
        }))
      } catch (err) {
        if (id !== requestId.current) return
        setState((s) => ({
          ...s,
          loading: false,
          loadingMore: false,
          error: err instanceof Error ? err.message : 'Something went wrong',
        }))
      }
    },
    [folder, search, filter],
  )

  useEffect(() => {
    void load(1)
  }, [load])

  const loadMore = useCallback(() => {
    if (state.hasMore && !state.loading && !state.loadingMore) void load(state.page + 1)
  }, [state.hasMore, state.loading, state.loadingMore, state.page, load])

  const refresh = useCallback(() => load(1), [load])

  /** Re-fetches everything already on screen without showing loaders (live updates). */
  const itemsShown = state.items.length
  const silentRefresh = useCallback(async () => {
    const id = ++requestId.current
    try {
      const res = await getEmails({ folder, search, filter, page: 1, pageSize: Math.min(Math.max(itemsShown, 30), 100) })
      if (id !== requestId.current) return
      setState((s) => ({ ...s, items: res.items, total: res.total, page: Math.ceil(res.items.length / 30) || 1, hasMore: res.items.length < res.total }))
    } catch {
      /* keep what we have; the next tick will try again */
    }
  }, [folder, search, filter, itemsShown])

  const updateItem = useCallback((id: string, patch: Partial<Email>) => {
    setState((s) => ({ ...s, items: s.items.map((e) => (e.id === id ? { ...e, ...patch } : e)) }))
  }, [])

  return { ...state, loadMore, refresh, silentRefresh, updateItem }
}
