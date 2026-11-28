import { forwardRef, type InputHTMLAttributes } from 'react'
import { cn } from '../../utils/cn'

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  error?: string
}

/** Filled input used on the login screen. */
export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { className, error, ...rest },
  ref,
) {
  return (
    <div className="w-full">
      <input
        ref={ref}
        aria-invalid={Boolean(error)}
        className={cn(
          'h-14 w-full rounded-md bg-surface px-4 text-sm text-ink outline-none transition-shadow',
          'placeholder:text-[#7b7f84] focus:ring-2 focus:ring-brand/30',
          error && 'ring-2 ring-red-300',
          className,
        )}
        {...rest}
      />
      {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
    </div>
  )
})
