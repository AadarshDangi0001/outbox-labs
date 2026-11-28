import { Menu, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Outlet, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { Avatar } from '../ui/Avatar'
import { IconButton } from '../ui/IconButton'
import { Logo } from '../ui/Logo'
import { Sidebar } from './Sidebar'

/** Dashboard shell: fixed sidebar on desktop, slide-in drawer on mobile. */
export function AppLayout() {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const { user } = useAuth()
  const { notify } = useToast()
  const [params, setParams] = useSearchParams()

  // result of the Slack OAuth redirect: /scheduled?slack=connected | error&message=...
  useEffect(() => {
    const slack = params.get('slack')
    if (!slack) return
    if (slack === 'connected') notify('Slack connected – rate-limit alerts are on')
    else notify(params.get('message') ?? 'Slack connection failed', 'error')
    setParams({}, { replace: true })
  }, [params, setParams, notify])

  useEffect(() => {
    document.body.style.overflow = drawerOpen ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [drawerOpen])

  return (
    <div className="flex min-h-full">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-[252px] shrink-0 overflow-y-auto lg:block">
        <Sidebar />
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 animate-fade-in bg-ink/30"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative h-full w-[280px] max-w-[85vw] animate-slide-in overflow-y-auto bg-white shadow-xl">
            <IconButton
              label="Close menu"
              onClick={() => setDrawerOpen(false)}
              className="absolute top-4 right-3"
            >
              <X className="size-5" />
            </IconButton>
            <Sidebar onNavigate={() => setDrawerOpen(false)} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-white px-4 lg:hidden">
          <IconButton label="Open menu" onClick={() => setDrawerOpen(true)} className="-ml-1.5 text-ink">
            <Menu className="size-5" />
          </IconButton>
          <Logo className="h-[22px] w-auto" />
          <div className="ml-auto">{user && <Avatar name={user.name} src={user.avatarUrl} />}</div>
        </header>

        <main className="min-w-0 flex-1">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
