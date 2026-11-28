import { useEffect, useRef, type ClipboardEvent, type KeyboardEvent } from 'react'
import { cn } from '../../utils/cn'

interface OtpInputProps {
  /** Digits typed so far; empty boxes are spaces, e.g. "12 4" */
  value: string
  onChange: (value: string) => void
  length?: number
  invalid?: boolean
  disabled?: boolean
}

/** Row of single-digit boxes. Supports typing, backspace, arrows and pasting the whole code. */
export function OtpInput({ value, onChange, length = 6, invalid, disabled }: OtpInputProps) {
  const refs = useRef<(HTMLInputElement | null)[]>([])
  // latest value, updated synchronously so fast typing never edits a stale copy
  const latest = useRef(value)
  useEffect(() => {
    latest.current = value
  }, [value])

  const digitAt = (i: number) => (value[i] && value[i] !== ' ' ? value[i] : '')
  const focus = (i: number) => refs.current[Math.max(0, Math.min(length - 1, i))]?.focus()

  const setDigit = (i: number, digit: string) => {
    const chars = Array.from({ length }, (_, k) => latest.current[k] ?? ' ')
    chars[i] = digit || ' '
    const next = chars.join('').trimEnd()
    latest.current = next
    onChange(next)
  }

  const handleKey = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digitAt(i)) {
      e.preventDefault()
      setDigit(i - 1, '')
      focus(i - 1)
    } else if (e.key === 'ArrowLeft') focus(i - 1)
    else if (e.key === 'ArrowRight') focus(i + 1)
  }

  /** Fills boxes from position `start` (paste, or SMS/email autofill that drops the whole code in one box). */
  const fillFrom = (start: number, digits: string) => {
    const chars = Array.from({ length }, (_, k) => latest.current[k] ?? ' ')
    for (let k = 0; k < digits.length && start + k < length; k++) chars[start + k] = digits[k]
    const next = chars.join('').trimEnd()
    latest.current = next
    onChange(next)
    focus(Math.min(start + digits.length, length - 1))
  }

  const handlePaste = (i: number, e: ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length)
    if (!pasted) return
    e.preventDefault()
    fillFrom(pasted.length === length ? 0 : i, pasted)
  }

  return (
    <div className="flex justify-between gap-2" role="group" aria-label="Verification code">
      {Array.from({ length }, (_, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el
          }}
          value={digitAt(i)}
          disabled={disabled}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          aria-label={`Digit ${i + 1}`}
          onChange={(e) => {
            const typed = e.target.value.replace(/\D/g, '')
            // several digits at once (autofill) → spread them; otherwise keep the newest digit
            const fresh = typed.startsWith(digitAt(i)) && digitAt(i) ? typed.slice(1) : typed
            if (fresh.length > 1) return fillFrom(i, fresh)
            setDigit(i, fresh.slice(-1))
            if (fresh) focus(i + 1)
          }}
          onKeyDown={(e) => handleKey(i, e)}
          onPaste={(e) => handlePaste(i, e)}
          onFocus={(e) => e.target.select()}
          className={cn(
            'h-14 w-full min-w-0 rounded-md bg-surface text-center text-xl font-semibold text-ink outline-none transition-shadow focus:ring-2 focus:ring-brand/30',
            invalid && 'ring-2 ring-red-300',
          )}
        />
      ))}
    </div>
  )
}
