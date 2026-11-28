import { Check, Filter, RotateCw, Search, X } from 'lucide-react'
import { useState } from 'react'
import type { EmailFilter, MailboxFolder } from '../../types'
import { cn } from '../../utils/cn'
import { IconButton } from '../ui/IconButton'
import { MenuItem, Popover } from '../ui/Popover'

const FILTERS: Record<MailboxFolder, { value: EmailFilter; label: string }[]> = {
  scheduled: [
    { value: 'all', label: 'All scheduled' },
    { value: 'starred', label: 'Starred' },
  ],
  sent: [
    { value: 'all', label: 'All sent' },
    { value: 'sent', label: 'Delivered' },
    { value: 'failed', label: 'Failed' },
    { value: 'starred', label: 'Starred' },
  ],
}

interface MailboxToolbarProps {
  folder: MailboxFolder
  search: string
  onSearchChange: (value: string) => void
  filter: EmailFilter
  onFilterChange: (value: EmailFilter) => void
  onRefresh: () => void
  refreshing: boolean
}

/** Search bar + filter menu + refresh button above the list. */
export function MailboxToolbar({
  folder,
  search,
  onSearchChange,
  filter,
  onFilterChange,
  onRefresh,
  refreshing,
}: MailboxToolbarProps) {
  const [filterOpen, setFilterOpen] = useState(false)

  return (
    <div className="flex items-center gap-2 sm:gap-3">
      <label className="relative flex h-[38px] min-w-0 flex-1 items-center md:max-w-[672px]">
        <Search className="pointer-events-none absolute left-3.5 size-4 text-[#9ca3b4]" strokeWidth={2} />
        <span className="sr-only">Search emails</span>
        <input
          type="search"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search"
          className="h-full w-full rounded-full bg-surface pr-9 pl-10 text-sm text-ink outline-none placeholder:text-[#9ca3b4] focus:ring-2 focus:ring-brand/25 [&::-webkit-search-cancel-button]:hidden"
        />
        {search && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            aria-label="Clear search"
            className="absolute right-3 rounded p-0.5 text-muted hover:text-ink"
          >
            <X className="size-3.5" />
          </button>
        )}
      </label>

      <Popover
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        className="w-44 p-1.5"
        trigger={
          <IconButton
            label="Filter"
            onClick={() => setFilterOpen((v) => !v)}
            active={filter !== 'all'}
            className={cn(filter !== 'all' && 'text-brand')}
          >
            <Filter className="size-[17px]" strokeWidth={1.75} />
          </IconButton>
        }
      >
        <div role="menu" aria-label="Filter emails">
          {FILTERS[folder].map((f) => (
            <MenuItem
              key={f.value}
              active={filter === f.value}
              onClick={() => {
                onFilterChange(f.value)
                setFilterOpen(false)
              }}
            >
              <span className="flex-1">{f.label}</span>
              {filter === f.value && <Check className="size-3.5 text-brand" />}
            </MenuItem>
          ))}
        </div>
      </Popover>

      <IconButton label="Refresh" onClick={onRefresh} disabled={refreshing}>
        <RotateCw className={cn('size-[17px]', refreshing && 'animate-spin')} strokeWidth={1.75} />
      </IconButton>
    </div>
  )
}
