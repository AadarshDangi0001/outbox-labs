import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'

interface PageHeaderProps {
  title: ReactNode
  /** Where the back arrow goes (defaults to browser history) */
  backTo?: string
  actions?: ReactNode
}

/** "← Title ....... actions" bar used on the detail and compose screens. */
export function PageHeader({ title, backTo, actions }: PageHeaderProps) {
  const navigate = useNavigate()

  const goBack = () => {
    if (backTo) navigate(backTo)
    else if (window.history.length > 1) navigate(-1)
    else navigate('/scheduled')
  }

  return (
    <header className="sticky top-0 z-20 flex items-center gap-2 bg-white/95 px-4 py-3 backdrop-blur sm:px-5 sm:py-4">
      <button
        type="button"
        onClick={goBack}
        aria-label="Go back"
        className="-ml-1 rounded-md p-1 text-ink transition-colors hover:bg-surface"
      >
        <ArrowLeft className="size-5 sm:size-[22px]" strokeWidth={1.75} />
      </button>
      <h1 className="min-w-0 flex-1 truncate text-lg text-ink sm:text-xl">{title}</h1>
      {actions && <div className="flex shrink-0 items-center gap-1 sm:gap-2">{actions}</div>}
    </header>
  )
}
