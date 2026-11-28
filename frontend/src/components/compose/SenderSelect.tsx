import { Check, ChevronDown, Plus } from 'lucide-react'
import { useState } from 'react'
import type { Sender } from '../../types'
import { cn } from '../../utils/cn'
import { MenuItem, Popover } from '../ui/Popover'
import { Spinner } from '../ui/Spinner'

interface SenderSelectProps {
  senders: Sender[]
  value: string
  onChange: (id: string) => void
  /** Creates another Ethereal sender account (multiple senders) */
  onCreate?: () => Promise<void>
}

/** Grey "sender@domain ⌄" pill to choose the sending account. */
export function SenderSelect({ senders, value, onChange, onCreate }: SenderSelectProps) {
  const [open, setOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const current = senders.find((s) => s.id === value)

  return (
    <Popover
      open={open}
      onClose={() => setOpen(false)}
      align="left"
      className="w-64 max-w-[calc(100vw-2rem)] p-1.5"
      trigger={
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-haspopup="listbox"
          aria-expanded={open}
          className="inline-flex h-[38px] max-w-full items-center gap-1.5 rounded-md bg-surface px-2.5 text-sm text-ink transition-colors hover:bg-[#eef1ed]"
        >
          <span className="truncate">{current?.email ?? 'Select sender'}</span>
          <ChevronDown
            className={cn('size-4 shrink-0 text-[#aaabb0] transition-transform', open && 'rotate-180')}
          />
        </button>
      }
    >
      <div role="listbox" aria-label="Sender">
        {senders.map((s) => (
          <MenuItem
            key={s.id}
            active={s.id === value}
            onClick={() => {
              onChange(s.id)
              setOpen(false)
            }}
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate">{s.name}</span>
              <span className="block truncate text-xs font-normal text-muted">{s.email}</span>
            </span>
            {s.id === value && <Check className="size-3.5 text-brand" />}
          </MenuItem>
        ))}
        {onCreate && (
          <div className="mt-1 border-t border-line pt-1">
            <MenuItem
              icon={creating ? <Spinner className="size-4 text-brand" /> : <Plus className="size-4 text-brand-line" />}
              onClick={async () => {
                if (creating) return
                setCreating(true)
                await onCreate().finally(() => setCreating(false))
                setOpen(false)
              }}
            >
              <span className="text-brand-line">{creating ? 'Creating sender…' : 'Add Ethereal sender'}</span>
            </MenuItem>
          </div>
        )}
      </div>
    </Popover>
  )
}
