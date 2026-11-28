import { FileText, X } from 'lucide-react'
import { formatFileSize } from '../../utils/format'

interface AttachmentCardProps {
  name: string
  size?: number
  url: string
  mimeType: string
  /** Compose screen shows just the preview without the caption */
  compact?: boolean
  onRemove?: () => void
}

export function AttachmentCard({ name, size, url, mimeType, compact, onRemove }: AttachmentCardProps) {
  const isImage = mimeType.startsWith('image/')

  return (
    <figure className="group relative w-[210px] max-w-full overflow-hidden rounded-lg bg-[#f8f9fb]">
      {isImage ? (
        <img src={url} alt={name} className="h-[116px] w-full object-cover" />
      ) : (
        <div className="flex h-[116px] w-full items-center justify-center bg-surface text-muted">
          <FileText className="size-8" strokeWidth={1.5} />
        </div>
      )}

      {!compact && (
        <figcaption className="px-2.5 pt-2 pb-2.5">
          <p className="truncate text-[13px] leading-5 font-medium text-ink">{name}</p>
          {size !== undefined && <p className="text-[11px] leading-4 text-[#6b7280]">{formatFileSize(size)}</p>}
        </figcaption>
      )}

      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${name}`}
          className="absolute top-1.5 right-1.5 rounded-full bg-black/55 p-1 text-white opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100"
        >
          <X className="size-3.5" />
        </button>
      )}
    </figure>
  )
}
