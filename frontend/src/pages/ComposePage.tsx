import { Paperclip } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { NumberBox } from '../components/compose/NumberBox'
import { RecipientField } from '../components/compose/RecipientField'
import { RichTextEditor } from '../components/compose/RichTextEditor'
import { SendLaterPopover } from '../components/compose/SendLaterPopover'
import { SenderSelect } from '../components/compose/SenderSelect'
import { AttachmentCard } from '../components/email/AttachmentCard'
import { PageHeader } from '../components/layout/PageHeader'
import { Button } from '../components/ui/Button'
import { IconButton } from '../components/ui/IconButton'
import { useAuth } from '../context/AuthContext'
import { useMailbox } from '../context/MailboxContext'
import { useToast } from '../context/ToastContext'
import { createSender, getSenders, scheduleEmails } from '../services/emailService'
import type { Sender } from '../types'
import { formatScheduleLabel } from '../utils/format'

interface ComposeErrors {
  recipients?: string
  subject?: string
  body?: string
  delay?: string
  hourlyLimit?: string
}

const isBlankHtml = (html: string) => html.replace(/<[^>]+>|&nbsp;/g, '').trim() === ''

function FieldRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:gap-0">
      <span className="text-[13px] text-ink sm:w-[54px] sm:shrink-0 sm:pt-3">{label}</span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

export function ComposePage() {
  const navigate = useNavigate()
  const { notify } = useToast()
  const { refreshCounts } = useMailbox()
  const { user } = useAuth()

  const [senders, setSenders] = useState<Sender[]>([])
  const [senderId, setSenderId] = useState('')
  const [recipients, setRecipients] = useState<string[]>([])
  const [leadsFile, setLeadsFile] = useState<string | null>(null)
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [delaySec, setDelaySec] = useState('')
  const [hourlyLimit, setHourlyLimit] = useState('')
  const [attachments, setAttachments] = useState<File[]>([])
  const [sendAt, setSendAt] = useState<Date | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [errors, setErrors] = useState<ComposeErrors>({})
  const [submitting, setSubmitting] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    getSenders()
      .then((list) => {
        setSenders(list)
        setSenderId((id) => id || list[0]?.id || '')
      })
      .catch(() => notify('Could not load sender accounts', 'error'))
  }, [notify])

  const previews = useMemo(
    () => attachments.map((f) => ({ file: f, url: URL.createObjectURL(f) })),
    [attachments],
  )
  useEffect(() => () => previews.forEach((p) => URL.revokeObjectURL(p.url)), [previews])

  const handleCreateSender = async () => {
    try {
      const sender = await createSender(user?.name ?? 'Sender')
      setSenders((list) => [...list, sender])
      setSenderId(sender.id)
      notify(`New sender ready: ${sender.email}`)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not create sender', 'error')
    }
  }

  const validate = (): ComposeErrors => {
    const next: ComposeErrors = {}
    if (!recipients.length) next.recipients = 'Add at least one recipient or upload a leads list'
    if (!subject.trim()) next.subject = 'Subject is required'
    if (isBlankHtml(body)) next.body = 'Write a message before sending'
    if (delaySec === '') next.delay = 'Set the delay between emails'
    if (!hourlyLimit || Number(hourlyLimit) < 1) next.hourlyLimit = 'Hourly limit must be at least 1'
    return next
  }

  const handleSubmit = async (e?: FormEvent) => {
    e?.preventDefault()
    const next = validate()
    setErrors(next)
    const first = Object.values(next)[0]
    if (first) {
      notify(first, 'error')
      return
    }
    if (sendAt && sendAt.getTime() < Date.now()) {
      notify('The scheduled time is in the past', 'error')
      return
    }

    setSubmitting(true)
    try {
      const res = await scheduleEmails({
        senderId,
        recipients,
        subject: subject.trim(),
        body,
        startTime: (sendAt ?? new Date()).toISOString(),
        delayBetweenEmails: Number(delaySec),
        hourlyLimit: Number(hourlyLimit),
        attachments,
      })
      await refreshCounts()
      notify(
        `${res.scheduledCount} email${res.scheduledCount === 1 ? '' : 's'} scheduled · first send ${formatScheduleLabel(
          new Date(res.firstSendAt),
        )}`,
      )
      navigate('/scheduled')
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not schedule emails', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="min-h-full pb-16">
      <PageHeader
        title="Compose New Email"
        backTo="/scheduled"
        actions={
          <>
            <IconButton label="Attach files" onClick={() => fileRef.current?.click()} className="relative">
              <Paperclip className="size-[18px]" strokeWidth={1.75} />
              {attachments.length > 0 && (
                <span className="absolute right-0.5 bottom-0.5 text-[9px] leading-none font-semibold text-brand-line">
                  {attachments.length}
                </span>
              )}
            </IconButton>
            <input
              ref={fileRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => {
                const files = Array.from(e.target.files ?? [])
                if (files.length) setAttachments((prev) => [...prev, ...files])
                e.target.value = ''
              }}
            />
            <SendLaterPopover open={pickerOpen} onOpenChange={setPickerOpen} value={sendAt} onChange={setSendAt} />
            <Button
              type="submit"
              variant="outline"
              size="sm"
              loading={submitting}
              className="ml-1 min-w-[84px] sm:min-w-[100px]"
              title={sendAt ? `Scheduled for ${formatScheduleLabel(sendAt)}` : 'Start sending now'}
            >
              {sendAt ? 'Send Later' : 'Send'}
            </Button>
          </>
        }
      />

      <div className="mx-auto mt-2 flex max-w-[1040px] flex-col gap-3 px-4 sm:mt-3 sm:gap-4 sm:px-6 lg:px-0">
        {sendAt && (
          <p className="rounded-md bg-brand-soft px-3 py-2 text-xs text-ink-soft sm:ml-[54px]">
            Sending starts <span className="font-medium text-ink">{formatScheduleLabel(sendAt)}</span>
          </p>
        )}

        <FieldRow label="From">
          <SenderSelect senders={senders} value={senderId} onChange={setSenderId} onCreate={handleCreateSender} />
        </FieldRow>

        <FieldRow label="To">
          <RecipientField
            recipients={recipients}
            onChange={(list) => {
              setRecipients(list)
              if (!list.length) setLeadsFile(null)
            }}
            fileName={leadsFile}
            onFileNameChange={setLeadsFile}
            invalid={Boolean(errors.recipients)}
          />
        </FieldRow>

        <FieldRow label="Subject">
          <input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Subject"
            aria-label="Subject"
            aria-invalid={Boolean(errors.subject)}
            className={`h-[46px] w-full border-b bg-transparent text-sm text-ink outline-none placeholder:text-[#9ca3af] ${
              errors.subject ? 'border-red-300' : 'border-line'
            }`}
          />
        </FieldRow>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 py-1">
          <NumberBox
            label="Delay between 2 emails"
            value={delaySec}
            onChange={setDelaySec}
            hint="Seconds to wait between two emails"
            invalid={Boolean(errors.delay)}
          />
          <NumberBox
            label="Hourly Limit"
            value={hourlyLimit}
            onChange={setHourlyLimit}
            hint="Maximum emails sent per hour"
            invalid={Boolean(errors.hourlyLimit)}
          />
        </div>

        <div className="mt-1">
          <RichTextEditor value={body} onChange={setBody} invalid={Boolean(errors.body)} />
        </div>

        {previews.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-3">
            {previews.map(({ file, url }, i) => (
              <AttachmentCard
                key={`${file.name}-${i}`}
                name={file.name}
                size={file.size}
                url={url}
                mimeType={file.type}
                compact={file.type.startsWith('image/')}
                onRemove={() => setAttachments((prev) => prev.filter((_, j) => j !== i))}
              />
            ))}
          </div>
        )}
      </div>
    </form>
  )
}
