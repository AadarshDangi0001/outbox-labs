import type { ButtonHTMLAttributes } from 'react'
import { cn } from '../../utils/cn'

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string
  active?: boolean
}

export function IconButton({ label, active, className, children, type = 'button', ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted transition-colors',
        'hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-brand',
        'disabled:cursor-not-allowed disabled:opacity-50',
        active && 'bg-surface text-ink',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}
