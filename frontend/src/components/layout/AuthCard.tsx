import type { ReactNode } from 'react'

/** Centered white card used by Login, Sign up and Verify email (Figma login layout). */
export function AuthCard({ title, children, footer }: { title: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="flex min-h-full items-center justify-center bg-white px-4 py-10">
      <div className="w-full max-w-[495px]">
        <div className="rounded-lg border border-line bg-white px-5 pt-10 pb-10 sm:px-[58px] sm:pt-[52px] sm:pb-[52px]">
          <h1 className="text-center text-[32px] leading-10 font-semibold text-ink">{title}</h1>
          {children}
        </div>
        {footer && <p className="mt-5 text-center text-sm text-muted">{footer}</p>}
      </div>
    </div>
  )
}

/** "──── text ────" divider */
export function AuthDivider({ children }: { children: ReactNode }) {
  return (
    <div className="my-7 flex items-center gap-4 text-xs tracking-wide text-[#9ca3af]">
      <span className="h-px flex-1 bg-line" />
      {children}
      <span className="h-px flex-1 bg-line" />
    </div>
  )
}
