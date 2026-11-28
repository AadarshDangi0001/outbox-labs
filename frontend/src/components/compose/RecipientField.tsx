import { Upload } from 'lucide-react'
import { useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react'
import { useToast } from '../../context/ToastContext'
import { cn } from '../../utils/cn'
import { extractEmails, isValidEmail, readLeadsFile } from '../../utils/leads'

interface RecipientFieldProps {
  recipients: string[]
  onChange: (recipients: string[]) => void
  /** Name of the uploaded leads file, shown under the field */
  fileName: string | null
  onFileNameChange: (name: string | null) => void
  invalid?: boolean
}

const VISIBLE_CHIPS = 3

function Chip({ children, onClick, title }: { children: string; onClick?: () => void; title?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className="inline-flex h-[26px] max-w-[200px] shrink-0 items-center truncate rounded-full border border-brand-line bg-brand-soft px-2.5 text-xs text-ink transition-colors hover:bg-[#d8f0e0]"
    >
      {children}
    </button>
  )
}

/** "To" row: email chips + manual entry + CSV / TXT leads upload. */
export function RecipientField({
  recipients,
  onChange,
  fileName,
  onFileNameChange,
  invalid,
}: RecipientFieldProps) {
  const { notify } = useToast()
  const [draft, setDraft] = useState('')
  const [expanded, setExpanded] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const addMany = (list: string[]) => {
    const next = [...recipients]
    for (const email of list) if (!next.includes(email)) next.push(email)
    onChange(next)
  }

  const commitDraft = () => {
    const value = draft.trim().replace(/,$/, '')
    if (!value) return
    if (!isValidEmail(value)) {
      notify(`"${value}" is not a valid email address`, 'error')
      return
    }
    addMany([value.toLowerCase()])
    setDraft('')
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',' || e.key === ' ') {
      e.preventDefault()
      commitDraft()
    } else if (e.key === 'Backspace' && !draft && recipients.length) {
      onChange(recipients.slice(0, -1))
    }
  }

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const found = extractEmails(e.clipboardData.getData('text'))
    if (found.length > 1) {
      e.preventDefault()
      addMany(found)
    }
  }

  const handleFile = async (file: File | undefined) => {
    if (!file) return
    try {
      const emails = await readLeadsFile(file)
      if (!emails.length) {
        notify(`No email addresses found in ${file.name}`, 'error')
        return
      }
      onChange(emails)
      onFileNameChange(file.name)
      setExpanded(false)
      notify(`${emails.length} email addresses detected in ${file.name}`)
    } catch {
      notify('Could not read that file', 'error')
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const visible = expanded ? recipients : recipients.slice(0, VISIBLE_CHIPS)
  const hidden = recipients.length - visible.length

  return (
    <div>
      <div
        className={cn(
          'flex min-h-[46px] items-center gap-2 border-b py-2',
          invalid ? 'border-red-300' : 'border-line',
        )}
      >
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
          {visible.map((email) => (
            <Chip
              key={email}
              title="Click to remove"
              onClick={() => onChange(recipients.filter((r) => r !== email))}
            >
              {email}
            </Chip>
          ))}
          {hidden > 0 && (
            <Chip title="Show all recipients" onClick={() => setExpanded(true)}>
              {`+${hidden}`}
            </Chip>
          )}
          <input
            type="email"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            onBlur={commitDraft}
            placeholder={recipients.length ? '' : 'recipient@example.com'}
            aria-label="Recipients"
            className="h-[26px] min-w-[140px] flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-[#9ca3af]"
          />
        </div>

        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-md px-1.5 py-1 text-sm font-medium text-brand-line transition-colors hover:bg-brand-soft"
        >
          <Upload className="size-4" strokeWidth={1.75} />
          <span className="hidden sm:inline">Upload List</span>
          <span className="sm:hidden">Upload</span>
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".csv,.txt,text/csv,text/plain"
          className="hidden"
          onChange={(e) => void handleFile(e.target.files?.[0])}
        />
      </div>

      {recipients.length > 0 && (
        <p className="mt-1.5 text-xs text-muted">
          <span className="font-medium text-ink-soft">{recipients.length}</span> email address
          {recipients.length === 1 ? '' : 'es'} detected
          {fileName && <> from {fileName}</>}
          {expanded && recipients.length > VISIBLE_CHIPS && (
            <button type="button" onClick={() => setExpanded(false)} className="ml-2 text-brand-line hover:underline">
              Show less
            </button>
          )}
        </p>
      )}
    </div>
  )
}
