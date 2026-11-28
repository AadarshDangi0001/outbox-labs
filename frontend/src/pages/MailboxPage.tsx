import { Clock3, Inbox, SearchX, Send } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { EmailRow, EmailRowSkeleton } from '../components/email/EmailRow'
import { MailboxToolbar } from '../components/email/MailboxToolbar'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'
import { Spinner } from '../components/ui/Spinner'
import { useMailbox } from '../context/MailboxContext'
import { useToast } from '../context/ToastContext'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { useEmailList } from '../hooks/useEmailList'
import { toggleStar } from '../services/emailService'
import type { Email, EmailFilter, MailboxFolder } from '../types'

const COPY: Record<MailboxFolder, { emptyTitle: string; emptyText: string; icon: typeof Clock3 }> = {
  scheduled: {
    emptyTitle: 'No scheduled emails',
    emptyText: 'Emails you schedule will wait here until it is time to send them.',
    icon: Clock3,
  },
  sent: {
    emptyTitle: 'No sent emails yet',
    emptyText: 'Once your scheduled emails go out, they will show up here.',
    icon: Send,
  },
}

const POLL_MS = 8_000

export function MailboxPage({ folder }: { folder: MailboxFolder }) {
  const { notify } = useToast()
  const { refreshCounts } = useMailbox()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<EmailFilter>('all')
  const debouncedSearch = useDebouncedValue(search)
  // (the route remounts this page per folder, so search/filter reset on switch)

  const list = useEmailList(folder, debouncedSearch, filter)
  const { loadMore, updateItem, silentRefresh } = list

  useEffect(() => {
    if (list.error) notify(list.error, 'error')
  }, [list.error, notify])

  // live updates: the worker sends emails in the background, so poll while the tab is visible
  useEffect(() => {
    const tick = () => {
      if (document.visibilityState !== 'visible') return
      void silentRefresh()
      void refreshCounts()
    }
    const timer = setInterval(tick, POLL_MS)
    return () => clearInterval(timer)
  }, [silentRefresh, refreshCounts])

  // infinite scroll
  const sentinel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = sentinel.current
    if (!el) return
    const observer = new IntersectionObserver((entries) => entries[0]?.isIntersecting && loadMore(), {
      rootMargin: '300px',
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [loadMore])

  const handleToggleStar = useCallback(
    async (email: Email) => {
      updateItem(email.id, { starred: !email.starred }) // optimistic
      try {
        await toggleStar(email.id)
      } catch {
        updateItem(email.id, { starred: email.starred })
        notify('Could not update the star', 'error')
      }
    },
    [updateItem, notify],
  )

  const handleRefresh = () => {
    void list.refresh()
    void refreshCounts()
  }

  const copy = COPY[folder]
  const isFiltered = Boolean(debouncedSearch.trim()) || filter !== 'all'

  return (
    <div className="flex min-h-full flex-col">
      <div className="sticky top-14 z-10 bg-white px-4 pt-4 pb-3 sm:px-6 lg:top-0 lg:pt-[21px] lg:pr-4 lg:pb-[14px] lg:pl-6">
        <MailboxToolbar
          folder={folder}
          search={search}
          onSearchChange={setSearch}
          filter={filter}
          onFilterChange={setFilter}
          onRefresh={handleRefresh}
          refreshing={list.loading && list.items.length > 0}
        />
      </div>

      <section aria-label={folder === 'scheduled' ? 'Scheduled emails' : 'Sent emails'} className="lg:pr-4 lg:pl-6">
        {list.loading && list.items.length === 0 ? (
          <ul aria-busy="true">
            {Array.from({ length: 8 }, (_, i) => (
              <EmailRowSkeleton key={i} />
            ))}
          </ul>
        ) : list.error && list.items.length === 0 ? (
          <EmptyState
            icon={<Inbox className="size-6" />}
            title="Couldn’t load emails"
            description={list.error}
            action={
              <Button variant="outline" onClick={handleRefresh}>
                Try again
              </Button>
            }
          />
        ) : list.items.length === 0 ? (
          isFiltered ? (
            <EmptyState
              icon={<SearchX className="size-6" />}
              title="No matching emails"
              description="Try a different search term or clear the filter."
              action={
                <Button
                  variant="outline"
                  onClick={() => {
                    setSearch('')
                    setFilter('all')
                  }}
                >
                  Clear search
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={<copy.icon className="size-6" />}
              title={copy.emptyTitle}
              description={copy.emptyText}
              action={
                <Button variant="outline" onClick={() => navigate('/compose')}>
                  Compose email
                </Button>
              }
            />
          )
        ) : (
          <>
            <ul className={list.loading ? 'opacity-60 transition-opacity' : undefined}>
              {list.items.map((email) => (
                <EmailRow key={email.id} email={email} onToggleStar={handleToggleStar} />
              ))}
            </ul>
            <div ref={sentinel} className="flex h-16 items-center justify-center text-brand">
              {list.loadingMore && <Spinner />}
              {!list.hasMore && list.items.length > 10 && (
                <span className="text-xs text-muted">You’ve reached the end · {list.total} emails</span>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  )
}
