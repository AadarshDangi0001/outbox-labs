import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { AuthCard } from '../components/layout/AuthCard'
import { Button } from '../components/ui/Button'
import { OtpInput } from '../components/ui/OtpInput'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import type { OtpSent } from '../types'

function secondsUntil(iso?: string): number {
  return iso ? Math.max(0, Math.ceil((Date.parse(iso) - Date.now()) / 1000)) : 0
}

/** Step 2 of sign-up: enter the 6-digit code that was e-mailed. */
export function VerifyEmailPage() {
  const { verifyEmail, resendOtp } = useAuth()
  const { notify } = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const email = params.get('email') ?? ''

  const [sent, setSent] = useState<OtpSent | null>((location.state as OtpSent | null) ?? null)
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [verifying, setVerifying] = useState(false)
  const [resending, setResending] = useState(false)
  const [cooldown, setCooldown] = useState(() => secondsUntil(sent?.resendAvailableAt))

  useEffect(() => {
    if (cooldown <= 0) return
    const t = setTimeout(() => setCooldown((s) => s - 1), 1000)
    return () => clearTimeout(t)
  }, [cooldown])

  if (!email) return <Navigate to="/signup" replace />

  const submit = async (value = code) => {
    if (!/^\d{6}$/.test(value)) {
      setError('Enter the 6-digit code')
      return
    }
    setVerifying(true)
    setError(null)
    try {
      await verifyEmail(email, value)
      notify('Email verified – welcome!')
      navigate('/scheduled', { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed')
      setCode('')
    } finally {
      setVerifying(false)
    }
  }

  const handleResend = async () => {
    setResending(true)
    try {
      const next = await resendOtp(email)
      setSent(next)
      setCooldown(secondsUntil(next.resendAvailableAt))
      setError(null)
      notify('A new code is on its way')
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not resend the code', 'error')
    } finally {
      setResending(false)
    }
  }

  return (
    <AuthCard
      title="Verify email"
      footer={
        <>
          Wrong email?{' '}
          <Link to="/signup" className="font-medium text-brand-line hover:underline">
            Sign up again
          </Link>
        </>
      }
    >
      <p className="mt-4 text-center text-sm text-muted">
        We sent a 6-digit code to <span className="font-medium break-all text-ink">{email}</span>
      </p>

      <form
        className="mt-8 flex flex-col gap-3"
        onSubmit={(e: FormEvent) => {
          e.preventDefault()
          void submit()
        }}
      >
        <OtpInput
          value={code}
          onChange={(v) => {
            setCode(v)
            setError(null)
            if (/^\d{6}$/.test(v)) void submit(v)
          }}
          invalid={Boolean(error)}
          disabled={verifying}
        />
        {error && <p className="text-center text-xs text-red-500">{error}</p>}

        <Button type="submit" size="lg" fullWidth className="mt-4 font-normal" loading={verifying}>
          Verify &amp; continue
        </Button>
      </form>

      <div className="mt-5 text-center text-sm text-muted">
        Didn’t get it?{' '}
        <button
          type="button"
          onClick={handleResend}
          disabled={cooldown > 0 || resending}
          className="font-medium text-brand-line hover:underline disabled:cursor-not-allowed disabled:text-subtle disabled:no-underline"
        >
          {cooldown > 0 ? `Resend in ${cooldown}s` : resending ? 'Sending…' : 'Resend code'}
        </button>
      </div>

      {sent?.devPreviewUrl && (
        <p className="mt-4 rounded-md bg-note-bg px-3 py-2 text-center text-xs text-ink-soft">
          Dev mode: the code went to a test inbox.{' '}
          <a href={sent.devPreviewUrl} target="_blank" rel="noreferrer" className="font-medium underline">
            Open it
          </a>
        </p>
      )}
    </AuthCard>
  )
}
