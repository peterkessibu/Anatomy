import { useState, type FormEvent, type ReactNode } from 'react'
import type { PasswordSignIn } from '../lib/userProfileContext.ts'
import { validateEmail, validatePassword } from '../lib/userProfile.ts'

export function LabOpening() {
  return (
    <main className="onboarding">
      <div className="onboarding-card">
        <p className="mark">Anatomy</p>
        <h1>Opening the lab…</h1>
      </div>
    </main>
  )
}

function initialAuthFlow(): 'signIn' | 'signUp' {
  try {
    return sessionStorage.getItem('anatomy-lab.auth-flow') === 'signIn' ? 'signIn' : 'signUp'
  } catch {
    return 'signUp'
  }
}

/** Email and password sign-in. The lab opens as soon as the session starts. */
export function SignIn({ account }: { account: (input: PasswordSignIn) => Promise<string | null> }) {
  const [flow, setFlow] = useState<'signIn' | 'signUp'>(initialAuthFlow)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [emailError, setEmailError] = useState<string | null>(null)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const nextEmailError = validateEmail(email)
    const nextPasswordError = validatePassword(password)
    setEmailError(nextEmailError)
    setPasswordError(nextPasswordError)
    setFormError(null)
    if (nextEmailError || nextPasswordError) return
    setBusy(true)
    const message = await account({ email, password, flow })
    setBusy(false)
    if (message) setFormError(message)
  }

  return (
    <main className="onboarding">
      <form className="onboarding-card" onSubmit={submit}>
        <p className="mark">Anatomy</p>
        <h1>{flow === 'signIn' ? 'Welcome back' : 'Welcome'}</h1>
        <p className="lead">
          {flow === 'signIn' ? 'Sign in with your email and password.' : 'Create an account with your email and a password.'}
        </p>
        <Field label="Email" error={emailError ?? undefined}>
          <input
            type="email"
            name="email"
            autoComplete="email"
            inputMode="email"
            autoFocus
            value={email}
            aria-invalid={emailError ? true : undefined}
            onChange={(event) => setEmail(event.target.value)}
          />
        </Field>
        <Field label="Password" hint={flow === 'signUp' ? 'At least 8 characters' : undefined} error={passwordError ?? undefined}>
          <PasswordInput
            value={password}
            autoComplete={flow === 'signUp' ? 'new-password' : 'current-password'}
            invalid={Boolean(passwordError)}
            onChange={setPassword}
          />
        </Field>
        {formError ? (
          <p className="field-error" role="alert">
            {formError}
          </p>
        ) : null}
        <div className="onboarding-actions">
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setFlow((current) => (current === 'signUp' ? 'signIn' : 'signUp'))
              setFormError(null)
            }}
          >
            {flow === 'signUp' ? 'Already have an account? Sign in' : 'New here? Create an account'}
          </button>
          <button type="submit" className="primary" disabled={busy}>
            {busy ? 'Please wait…' : flow === 'signIn' ? 'Sign in' : 'Create account'}
          </button>
        </div>
      </form>
    </main>
  )
}

function PasswordInput({
  value,
  onChange,
  autoComplete,
  invalid,
}: {
  value: string
  onChange: (value: string) => void
  autoComplete: string
  invalid?: boolean
}) {
  const [visible, setVisible] = useState(false)
  return (
    <div className="password-field">
      <input
        type={visible ? 'text' : 'password'}
        name="password"
        autoComplete={autoComplete}
        value={value}
        aria-invalid={invalid ? true : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      <button
        type="button"
        className="password-toggle"
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        title={visible ? 'Hide password' : 'Show password'}
        onClick={(event) => {
          // The field sits inside a label; keep the click from refocusing the input oddly.
          event.preventDefault()
          setVisible((current) => !current)
        }}
      >
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d="M1.8 10S4.8 4.5 10 4.5 18.2 10 18.2 10 15.2 15.5 10 15.5 1.8 10 1.8 10Z" />
          <circle cx="10" cy="10" r="2.6" />
          {visible ? <path d="M3.5 16.5 16.5 3.5" /> : null}
        </svg>
      </button>
    </div>
  )
}

function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <label>
      <span>
        {label}
        {hint ? <small>{hint}</small> : null}
      </span>
      {children}
      {error ? (
        <p className="field-error" role="alert">
          {error}
        </p>
      ) : null}
    </label>
  )
}
