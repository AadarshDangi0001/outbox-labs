import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { GoogleIcon } from '../components/icons/GoogleIcon'
import { AuthCard, AuthDivider } from '../components/layout/AuthCard'
import { Button } from '../components/ui/Button'
import { TextField } from '../components/ui/TextField'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { ApiError } from '../services/http'
import { isValidEmail } from '../utils/leads'

interface FieldErrors {
  email?: string
  password?: string
}

export function LoginPage() {
  const { loginWithGoogle, loginWithEmail } = useAuth()
  const { notify } = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const redirectTo = (location.state as { from?: string } | null)?.from ?? '/scheduled'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [pending, setPending] = useState<'google' | 'email' | null>(null)

  // errors sent back by the Google OAuth callback (?error=...)
  useEffect(() => {
    const error = params.get('error')
    if (error) {
      notify(error, 'error')
      setParams({}, { replace: true })
    }
  }, [params, setParams, notify])

  const handleGoogle = () => {
    setPending('google')
    loginWithGoogle()
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const next: FieldErrors = {}
    if (!isValidEmail(email)) next.email = 'Enter a valid email address'
    if (!password) next.password = 'Enter your password'
    setErrors(next)
    if (Object.keys(next).length) return

    setPending('email')
    try {
      await loginWithEmail(email, password)
      navigate(redirectTo, { replace: true })
    } catch (err) {
      if (err instanceof ApiError && err.code === 'EMAIL_NOT_VERIFIED') {
        notify(err.message, 'info')
        navigate(`/verify-email?email=${encodeURIComponent(email)}`)
        return
      }
      notify(err instanceof Error ? err.message : 'Login failed', 'error')
    } finally {
      setPending(null)
    }
  }

  return (
    <AuthCard
      title="Login"
      footer={
        <>
          Don’t have an account?{' '}
          <Link to="/signup" className="font-medium text-brand-line hover:underline">
            Sign up
          </Link>
        </>
      }
    >
      <Button
        variant="soft"
        size="lg"
        fullWidth
        className="mt-8 font-normal"
        loading={pending === 'google'}
        disabled={pending !== null}
        leftIcon={<GoogleIcon />}
        onClick={handleGoogle}
      >
        Login with Google
      </Button>

      <AuthDivider>or sign up through email</AuthDivider>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
        <TextField
          type="email"
          autoComplete="email"
          placeholder="Email ID"
          aria-label="Email ID"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
        />
        <TextField
          type="password"
          autoComplete="current-password"
          placeholder="Password"
          aria-label="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
        />
        <Button
          type="submit"
          size="lg"
          fullWidth
          className="mt-4 font-normal"
          loading={pending === 'email'}
          disabled={pending !== null}
        >
          Login
        </Button>
      </form>
    </AuthCard>
  )
}
