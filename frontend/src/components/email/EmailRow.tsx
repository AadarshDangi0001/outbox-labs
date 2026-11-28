import { Star } from 'lucide-react'
import { memo } from 'react'
import { Link } from 'react-router-dom'
import type { Email } from '../../types'
import { cn } from '../../utils/cn'
import { StatusBadge } from './StatusBadge'

interface EmailRowProps {
  email: Email
  onToggleStar: (email: Email) => void
}

/** One line in the Scheduled / Sent list. Stacks into two lines on small screens. */
export const EmailRow = memo(function EmailRow({ email, onToggleStar }: EmailRowProps) {
  return (
    <li className="group relative border-b border-line">
      <Link
        to={`/email/${email.id}`}
        className="flex flex-col gap-1.5 px-4 py-3 transition-colors hover:bg-[#fafbfa] focus-visible:bg-[#fafbfa] focus-visible:outline-none sm:px-6 md:h-14 md:flex-row md:items-center md:gap-0 md:py-0 md:pr-14"
      >
        <span className="truncate pr-10 text-sm font-medium text-ink md:w-[208px] md:shrink-0 md:pr-4">
          To: {email.recipient.name}
        </span>

        <span className="flex min-w-0 flex-1 items-center gap-1.5">
          <StatusBadge email={email} />
          <span className="min-w-0 truncate text-sm">
            <span className="font-medium text-ink">{email.subject}</span>
            <span className="text-muted"> - {email.preview}</span>
          </span>
        </span>
      </Link>

      <button
        type="button"
        onClick={() => onToggleStar(email)}
        aria-label={email.starred ? 'Unstar email' : 'Star email'}
        aria-pressed={email.starred}
        className="absolute top-2.5 right-3 rounded-md p-1.5 text-[#c4c7cc] transition-colors hover:text-[#f5b301] sm:right-4 md:top-1/2 md:-translate-y-1/2"
      >
        <Star
          className={cn('size-[18px]', email.starred && 'fill-[#f5b301] text-[#f5b301]')}
          strokeWidth={1.5}
        />
      </button>
    </li>
  )
})

export function EmailRowSkeleton() {
  return (
    <li className="flex flex-col gap-2 border-b border-line px-4 py-3 sm:px-6 md:h-14 md:flex-row md:items-center md:gap-0 md:py-0">
      <span className="h-3.5 w-28 animate-pulse rounded bg-surface md:mr-[80px]" />
      <span className="flex flex-1 items-center gap-2">
        <span className="h-6 w-28 animate-pulse rounded-full bg-surface" />
        <span className="h-3.5 w-3/5 animate-pulse rounded bg-surface" />
      </span>
    </li>
  )
}
