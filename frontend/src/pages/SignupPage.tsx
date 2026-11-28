import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { GoogleIcon } from '../components/icons/GoogleIcon'
import { AuthCard, AuthDivider } from '../components/layout/AuthCard'
import { Button } from '../components/ui/Button'
import { TextField } from '../components/ui/TextField'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { ApiError } from '../services/http'
import { isValidEmail } from '../utils/leads'

interface FieldErrors {
  name?: string
  email?: string
  password?: string
}

function validate(name: string, email: string, password: string): FieldErrors {
  const errors: FieldErrors = {}
  if (name.trim().length < 2) errors.name = 'Enter your name'
  if (!isValidEmail(email)) errors.email = 'Enter a valid email address'
  if (password.length < 8) errors.password = 'Use at least 8 characters'
  else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) errors.password = 'Use letters and numbers'
  return errors
}

/** Email + password sign-up. The account is activated after the e-mailed OTP is verified. */
export function SignupPage() {
  const { signup, loginWithGoogle } = useAuth()
  const { notify } = useToast()
  const navigate = useNavigate()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [pending, setPending] = useState<'google' | 'email' | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const next = validate(name, email, password)
    setErrors(next)
    if (Object.keys(next).length) return

    setPending('email')
    try {
      const sent = await signup(name.trim(), email.trim(), password)
      notify(`We sent a 6-digit code to ${sent.email}`)
      navigate(`/verify-email?email=${encodeURIComponent(sent.email)}`, { state: sent })
    } catch (err) {
      if (err instanceof ApiError && err.details) setErrors(err.details)
      notify(err instanceof Error ? err.message : 'Sign up failed', 'error')
    } finally {
      setPending(null)
    }
  }

  return (
    <AuthCard
      title="Sign up"
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-brand-line hover:underline">
            Log in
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
        onClick={() => {
          setPending('google')
          loginWithGoogle()
        }}
      >
        Sign up with Google
      </Button>

      <AuthDivider>or sign up with email</AuthDivider>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
        <TextField
          autoComplete="name"
          placeholder="Full name"
          aria-label="Full name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
        />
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
          autoComplete="new-password"
          placeholder="Password (8+ characters, letters & numbers)"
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
          Create account
        </Button>
      </form>
    </AuthCard>
  )
}
