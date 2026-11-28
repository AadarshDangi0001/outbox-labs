import { useId } from 'react'
import { cn } from '../../utils/cn'

interface NumberBoxProps {
  label: string
  value: string
  onChange: (value: string) => void
  hint?: string
  invalid?: boolean
}

/** "Delay between 2 emails [ 00 ]" – small bordered numeric input. */
export function NumberBox({ label, value, onChange, hint, invalid }: NumberBoxProps) {
  const id = useId()
  return (
    <div className="flex items-center gap-2.5">
      <label htmlFor={id} className="text-[13px] whitespace-nowrap text-ink">
        {label}
      </label>
      <input
        id={id}
        inputMode="numeric"
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 5))}
        placeholder="00"
        title={hint}
        className={cn(
          'h-[38px] w-[70px] rounded-md border bg-white px-3 text-sm text-ink outline-none placeholder:text-[#c4c7cc] focus:border-brand-line',
          invalid ? 'border-red-300' : 'border-[#e5e7eb]',
        )}
      />
    </div>
  )
}
