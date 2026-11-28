import { Clock3, Send, type LucideIcon } from 'lucide-react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useMailbox } from '../../context/MailboxContext'
import type { MailboxFolder } from '../../types'
import { cn } from '../../utils/cn'
import { formatCount } from '../../utils/format'
import { Logo } from '../ui/Logo'
import { ProfileCard } from './ProfileCard'
import { SlackConnect } from './SlackConnect'

const NAV: { folder: MailboxFolder; label: string; icon: LucideIcon }[] = [
  { folder: 'scheduled', label: 'Scheduled', icon: Clock3 },
  { folder: 'sent', label: 'Sent', icon: Send },
]

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { counts } = useMailbox()
  const navigate = useNavigate()

  return (
    <div className="flex h-full flex-col px-2 pt-[19px] pb-4">
      <div className="px-[11px]">
        <Logo />
      </div>

      <div className="mt-3">
        <ProfileCard />
      </div>

      <button
        type="button"
        onClick={() => {
          onNavigate?.()
          navigate('/compose')
        }}
        className="mt-3 h-[34px] w-full rounded-full border-[1.5px] border-brand-line text-base font-medium text-brand-line transition-colors hover:bg-brand-soft"
      >
        Compose
      </button>

      <p className="mt-6 px-3 text-xs font-medium tracking-wide text-subtle uppercase">Core</p>

      <nav className="mt-0.5 flex flex-col gap-px" aria-label="Mailboxes">
        {NAV.map(({ folder, label, icon: Icon }) => (
          <NavLink
            key={folder}
            to={`/${folder}`}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'flex h-9 items-center gap-2.5 rounded-xl px-3 text-sm transition-colors',
                isActive ? 'bg-brand-soft font-semibold text-ink' : 'text-ink hover:bg-surface',
              )
            }
          >
            <Icon className="size-[18px] text-[#45525c]" strokeWidth={2} />
            <span className="flex-1">{label}</span>
            <span className="text-xs font-normal text-[#6b7280] tabular-nums">
              {counts ? formatCount(counts[folder]) : '–'}
            </span>
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto pt-6">
        <p className="px-3 text-xs font-medium tracking-wide text-subtle uppercase">Integrations</p>
        <div className="mt-0.5">
          <SlackConnect />
        </div>
      </div>
    </div>
  )
}
