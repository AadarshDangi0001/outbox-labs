import { useCallback, useRef, type ReactNode } from 'react'
import { useClickOutside } from '../../hooks/useClickOutside'
import { cn } from '../../utils/cn'

interface PopoverProps {
  open: boolean
  onClose: () => void
  /** The element that toggles the popover */
  trigger: ReactNode
  children: ReactNode
  align?: 'left' | 'right'
  /** Replaces the default "below the trigger" positioning classes */
  position?: string
  className?: string
}

/** Anchored floating panel that closes on outside click / Escape. */
export function Popover({ open, onClose, trigger, children, align = 'right', position, className }: PopoverProps) {
  const ref = useRef<HTMLDivElement>(null)
  const close = useCallback(() => onClose(), [onClose])
  useClickOutside(ref, close, open)

  return (
    <div ref={ref} className="relative">
      {trigger}
      {open && (
        <div
          className={cn(
            'z-30 animate-fade-in rounded-lg border border-line bg-white shadow-[0_8px_24px_rgba(21,25,44,0.12)]',
            position ?? cn('absolute top-full mt-2', align === 'right' ? 'right-0' : 'left-0'),
            className,
          )}
        >
          {children}
        </div>
      )}
    </div>
  )
}

interface MenuItemProps {
  children: ReactNode
  onClick: () => void
  active?: boolean
  icon?: ReactNode
  danger?: boolean
}

export function MenuItem({ children, onClick, active, icon, danger }: MenuItemProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-[13px] transition-colors',
        danger ? 'text-red-600 hover:bg-red-50' : 'text-ink hover:bg-surface',
        active && 'bg-brand-soft font-medium',
      )}
    >
      {icon}
      {children}
    </button>
  )
}
