import { CalendarDays, Clock3 } from 'lucide-react'
import { useRef, useState } from 'react'
import { cn } from '../../utils/cn'
import { toDateTimeLocalValue } from '../../utils/format'
import { Button } from '../ui/Button'
import { IconButton } from '../ui/IconButton'
import { Popover } from '../ui/Popover'

interface SendLaterPopoverProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  value: Date | null
  onChange: (date: Date | null) => void
}

function tomorrowAt(hours: number, minutes = 0): Date {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  d.setHours(hours, minutes, 0, 0)
  return d
}

function buildPresets() {
  return [
    { label: 'Tomorrow', date: tomorrowAt(8) },
    { label: 'Tomorrow, 10:00 AM', date: tomorrowAt(10) },
    { label: 'Tomorrow, 11:00 AM', date: tomorrowAt(11) },
    { label: 'Tomorrow, 3:00 PM', date: tomorrowAt(15) },
  ]
}

/** Clock button + "Send Later" card with quick picks and a date-time picker. */
export function SendLaterPopover({ open, onOpenChange, value, onChange }: SendLaterPopoverProps) {
  const [draft, setDraft] = useState<Date | null>(value)
  // dates are recalculated each time the card opens, so "Tomorrow" stays correct
  const [presets, setPresets] = useState(buildPresets)
  const [minValue, setMinValue] = useState(() => toDateTimeLocalValue(new Date()))
  const inputRef = useRef<HTMLInputElement>(null)

  const toggle = () => {
    if (!open) {
      setDraft(value)
      setPresets(buildPresets())
      setMinValue(toDateTimeLocalValue(new Date()))
    }
    onOpenChange(!open)
  }

  const isPreset = (d: Date) => draft?.getTime() === d.getTime()
  const customValue = draft && !presets.some((p) => isPreset(p.date)) ? toDateTimeLocalValue(draft) : ''

  return (
    <Popover
      open={open}
      onClose={() => onOpenChange(false)}
      position="fixed inset-x-4 top-16 sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2"
      className="sm:w-[318px]"
      trigger={
        <IconButton label="Schedule send" onClick={toggle} active={open || Boolean(value)} className={cn(value && 'text-brand-line')}>
          <Clock3 className="size-[18px]" strokeWidth={1.75} />
        </IconButton>
      }
    >
      <div className="flex min-h-[365px] flex-col p-4">
        <h2 className="text-sm font-medium text-ink">Send Later</h2>

        <label className="relative mt-4 flex items-center border-b border-line pb-2">
          <span className="sr-only">Pick date and time</span>
          <input
            ref={inputRef}
            type="datetime-local"
            value={customValue}
            min={minValue}
            onChange={(e) => setDraft(e.target.value ? new Date(e.target.value) : null)}
            className={cn(
              'w-full bg-transparent text-[13px] outline-none [&::-webkit-calendar-picker-indicator]:opacity-0',
              customValue ? 'text-ink' : 'text-transparent',
            )}
          />
          {!customValue && (
            <span className="pointer-events-none absolute left-0 text-[13px] text-[#9ca3af]">Pick date &amp; time</span>
          )}
          <button
            type="button"
            aria-label="Open calendar"
            onClick={() => inputRef.current?.showPicker?.()}
            className="absolute right-0 text-muted hover:text-ink"
          >
            <CalendarDays className="size-4" strokeWidth={1.75} />
          </button>
        </label>

        <ul className="mt-3 flex flex-col">
          {presets.map((p) => (
            <li key={p.label}>
              <button
                type="button"
                onClick={() => setDraft(p.date)}
                className={cn(
                  '-mx-2 w-[calc(100%+1rem)] rounded-md px-2 py-2 text-left text-[13px] transition-colors',
                  isPreset(p.date) ? 'bg-brand-soft font-medium text-ink' : 'text-ink-soft hover:bg-surface',
                )}
              >
                {p.label}
              </button>
            </li>
          ))}
        </ul>

        <div className="mt-auto flex items-center justify-end gap-3 pt-4">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="px-2 text-sm font-medium text-ink hover:text-ink-soft"
          >
            Cancel
          </button>
          <Button
            variant="outline"
            size="sm"
            className="w-[70px]"
            disabled={!draft}
            onClick={() => {
              onChange(draft)
              onOpenChange(false)
            }}
          >
            Done
          </Button>
        </div>
        {value && (
          <button
            type="button"
            onClick={() => {
              onChange(null)
              onOpenChange(false)
            }}
            className="mt-2 self-end text-xs text-muted hover:text-red-500"
          >
            Clear schedule (send now)
          </button>
        )}
      </div>
    </Popover>
  )
}
