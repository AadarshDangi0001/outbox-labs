import { useState } from 'react'
import { cn } from '../../utils/cn'
import { initials } from '../../utils/format'

interface AvatarProps {
  name: string
  src?: string
  className?: string
}

/** Photo avatar, or a green initial bubble when there is no photo (or it fails to load). */
export function Avatar({ name, src, className }: AvatarProps) {
  // remember which URL failed, so a new src gets a fresh try
  const [failedSrc, setFailedSrc] = useState<string | null>(null)

  if (src && src !== failedSrc) {
    return (
      <img
        src={src}
        alt={name}
        // Google profile photos (lh3.googleusercontent.com) return 403 when a Referer is sent
        referrerPolicy="no-referrer"
        onError={() => setFailedSrc(src)}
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
