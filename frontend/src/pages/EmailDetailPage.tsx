import DOMPurify from 'dompurify'
import { Archive, ChevronDown, ExternalLink, MailX, Star, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { AttachmentCard } from '../components/email/AttachmentCard'
import { StatusBadge } from '../components/email/StatusBadge'
import { PageHeader } from '../components/layout/PageHeader'
import { Avatar } from '../components/ui/Avatar'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'
import { IconButton } from '../components/ui/IconButton'
import { PageLoader } from '../components/ui/Spinner'
import { useAuth } from '../context/AuthContext'
import { useMailbox } from '../context/MailboxContext'
import { useToast } from '../context/ToastContext'
import { deleteEmail, getEmail, toggleStar } from '../services/emailService'
import type { Email } from '../types'
import { cn } from '../utils/cn'
import { firstName, formatDetailDate } from '../utils/format'

/** Remounts the page per id so loading state starts fresh for every email. */
export function EmailDetailPage() {
  const { id = '' } = useParams()
  return <EmailDetail key={id} id={id} />
}

function EmailDetail({ id }: { id: string }) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { notify } = useToast()
  const { refreshCounts } = useMailbox()

  const [email, setEmail] = useState<Email | null>(null)
  const [loading, setLoading] = useState(true)
  const [showDetails, setShowDetails] = useState(false)

  useEffect(() => {
    let active = true
    getEmail(id)
      .then((e) => active && setEmail(e))
      .catch(() => active && notify('Could not load this email', 'error'))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [id, notify])

  const backTo = email?.status === 'scheduled' ? '/scheduled' : '/sent'

  const handleStar = async () => {
    if (!email) return
    setEmail({ ...email, starred: !email.starred })
    try {
      await toggleStar(email.id)
    } catch {
      setEmail(email)
    }
  }

  const handleRemove = async (action: 'archive' | 'delete') => {
    if (!email) return
    try {
      await deleteEmail(email.id)
      await refreshCounts()
      notify(action === 'archive' ? 'Email archived' : 'Email deleted')
      navigate(backTo, { replace: true })
    } catch {
      notify('Something went wrong, please try again', 'error')
    }
  }

  if (loading) return <PageLoader />

  if (!email) {
    return (
      <div className="min-h-full">
        <PageHeader title="Email not found" backTo="/scheduled" />
        <EmptyState
          icon={<MailX className="size-6" />}
          title="This email doesn’t exist"
          description="It may have been deleted or the link is incorrect."
          action={
            <Button variant="outline" onClick={() => navigate('/scheduled')}>
              Back to inbox
            </Button>
          }
        />
      </div>
    )
  }

  const timestamp = email.sentAt ?? email.scheduledAt

  return (
    <div className="min-h-full pb-16">
      <PageHeader
        title={email.subject}
        backTo={backTo}
        actions={
          <>
            <IconButton label={email.starred ? 'Unstar' : 'Star'} onClick={handleStar}>
              <Star
                className={cn('size-[18px]', email.starred && 'fill-[#f5b301] text-[#f5b301]')}
                strokeWidth={1.75}
              />
            </IconButton>
            <IconButton label="Archive" onClick={() => void handleRemove('archive')}>
              <Archive className="size-[18px]" strokeWidth={1.75} />
            </IconButton>
            <IconButton label="Delete" onClick={() => void handleRemove('delete')}>
              <Trash2 className="size-[18px]" strokeWidth={1.75} />
            </IconButton>
            {user && (
              <>
                <span className="mx-1 hidden h-6 w-px bg-[#e5e7eb] sm:block" aria-hidden="true" />
                <Avatar name={user.name} src={user.avatarUrl} className="hidden sm:inline-flex" />
              </>
            )}
          </>
        }
      />

      <article className="mx-auto mt-2 max-w-[1040px] px-4 sm:mt-4 sm:px-6 lg:px-0">
        <div className="flex gap-3 sm:gap-[18px]">
          <Avatar name={email.sender.name} className="size-9 text-base" />

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
              <div className="min-w-0">
                <p className="truncate text-sm">
                  <span className="font-semibold text-ink">{email.sender.name}</span>{' '}
                  <span className="text-xs text-[#6b7280]">&lt;{email.sender.email}&gt;</span>
                </p>
                <button
                  type="button"
                  onClick={() => setShowDetails((v) => !v)}
                  aria-expanded={showDetails}
                  className="mt-0.5 inline-flex items-center gap-1 text-xs text-[#6b7280] hover:text-ink"
                >
                  to {email.recipient.email === user?.email ? 'me' : firstName(email.recipient.name)}
                  <ChevronDown className={cn('size-3.5 transition-transform', showDetails && 'rotate-180')} />
                </button>
              </div>
              <div className="flex items-center gap-2">
                {email.status !== 'sent' && <StatusBadge email={email} />}
                <time dateTime={timestamp} className="text-xs whitespace-nowrap text-[#6b7280]">
                  {formatDetailDate(timestamp)}
                </time>
              </div>
            </div>

            {showDetails && (
              <dl className="mt-3 grid animate-fade-in grid-cols-[56px_1fr] gap-y-1 rounded-lg border border-line p-3 text-xs">
                <dt className="text-muted">from</dt>
                <dd className="truncate text-ink">
                  {email.sender.name} &lt;{email.sender.email}&gt;
                </dd>
                <dt className="text-muted">to</dt>
                <dd className="truncate text-ink">
                  {email.recipient.name} &lt;{email.recipient.email}&gt;
                </dd>
                <dt className="text-muted">{email.status === 'scheduled' ? 'sends' : 'date'}</dt>
                <dd className="text-ink">{new Date(timestamp).toLocaleString()}</dd>
                <dt className="text-muted">status</dt>
                <dd className="text-ink capitalize">{email.status}</dd>
              </dl>
            )}

            <div
              className={cn(
                'mt-5 space-y-4 text-sm leading-6 text-[#2f3437] [&_em]:text-ink-soft',
                '[&_[data-callout]]:w-fit [&_[data-callout]]:max-w-full [&_[data-callout]]:space-y-1 [&_[data-callout]]:border-l-[3px] [&_[data-callout]]:border-note-bar [&_[data-callout]]:bg-note-bg [&_[data-callout]]:py-3 [&_[data-callout]]:pr-4 [&_[data-callout]]:pl-4',
                '[&_[data-callout]_strong]:font-semibold [&_[data-callout]_strong]:text-ink',
              )}
              // user-written HTML → sanitized before rendering
              dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(email.body) }}
            />

            {email.status === 'failed' && email.failureReason && (
              <p className="mt-5 rounded-md border border-red-100 bg-red-50 px-3 py-2 text-xs text-red-700">
                Sending failed: {email.failureReason}
              </p>
            )}
            {email.previewUrl && (
              <a
                href={email.previewUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium text-brand-line hover:underline"
              >
                <ExternalLink className="size-3.5" />
                View delivered message in Ethereal
              </a>
            )}

            {email.attachments.length > 0 && (
              <div className="mt-6 flex flex-wrap gap-4">
                {email.attachments.map((a) => (
                  <a key={a.id} href={a.url} target="_blank" rel="noreferrer" className="max-w-full">
                    <AttachmentCard name={a.name} size={a.size} url={a.url} mimeType={a.mimeType} />
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      </article>
    </div>
  )
}
