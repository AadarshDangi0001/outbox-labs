import { cn } from '../../utils/cn'
import { initials } from '../../utils/format'

interface AvatarProps {
  name: string
  src?: string
  className?: string
}

/** Photo avatar, or a green initial bubble when there is no photo. */
export function Avatar({ name, src, className }: AvatarProps) {
  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className={cn('size-8 shrink-0 rounded-full bg-surface object-cover', className)}
      />
    )
  }
  return (
    <span
      aria-label={name}
      className={cn(
        'inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-[#4cbf6b] text-sm font-medium text-white',
        className,
      )}
    >
      {initials(name)}
    </span>
  )
}
