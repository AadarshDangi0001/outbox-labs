import { Clock3, Loader2 } from 'lucide-react'
import type { Email } from '../../types'
import { cn } from '../../utils/cn'
import { formatBadgeTime } from '../../utils/format'

const base = 'inline-flex h-6 shrink-0 items-center gap-1 rounded-full border px-2 text-xs whitespace-nowrap'

/** Orange time pill for scheduled mails, grey "Sent" / red "Failed" pill otherwise. */
export function StatusBadge({ email }: { email: Pick<Email, 'status' | 'scheduledAt'> }) {
  switch (email.status) {
    case 'scheduled':
      return (
        <span className={cn(base, 'border-warn-line bg-warn-bg text-warn-text')}>
          <Clock3 className="size-3.5" strokeWidth={2} />
          {formatBadgeTime(email.scheduledAt)}
        </span>
      )
    case 'sending':
      return (
        <span className={cn(base, 'border-warn-line bg-warn-bg text-warn-text')}>
          <Loader2 className="size-3.5 animate-spin" strokeWidth={2} />
          Sending
        </span>
      )
    case 'failed':
      return <span className={cn(base, 'border-red-100 bg-red-50 text-red-600')}>Failed</span>
    default:
      return <span className={cn(base, 'border-transparent bg-[#ebecee] text-[#4b5058]')}>Sent</span>
  }
}
