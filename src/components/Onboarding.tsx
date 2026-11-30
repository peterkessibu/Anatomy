import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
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

/** How long the "Claimed" state shows before the lab opens. */
const CLAIMED_DELAY_MS = 7000

/**
 * Shown once, right after sign-up: the account's free voice minutes, with a button to
 * claim them. After claiming, the lab opens on its own after seven seconds.
 */
export function VoiceWelcome({ claim, onDone }: { claim: () => Promise<unknown>; onDone: () => void }) {
  const [stage, setStage] = useState<'offer' | 'claiming' | 'claimed'>('offer')
  const [error, setError] = useState<string | null>(null)
  const [secondsLeft, setSecondsLeft] = useState(CLAIMED_DELAY_MS / 1000)
  const doneRef = useRef(onDone)
  doneRef.current = onDone

  useEffect(() => {
    if (stage !== 'claimed') return
    const started = Date.now()
    const tick = window.setInterval(() => {
      setSecondsLeft(Math.max(0, Math.ceil((CLAIMED_DELAY_MS - (Date.now() - started)) / 1000)))
    }, 250)
    const leave = window.setTimeout(() => doneRef.current(), CLAIMED_DELAY_MS)
    return () => {
      window.clearInterval(tick)
      window.clearTimeout(leave)
    }
  }, [stage])

  const onClaim = async () => {
    setError(null)
    setStage('claiming')
    try {
      await claim()
      setStage('claimed')
    } catch {
      setStage('offer')
      setError('Could not claim your minutes. Check your connection and try again.')
    }
  }

  const claimed = stage === 'claimed'
  return (
    <main className="onboarding">
      <div className="onboarding-card welcome-card" data-claimed={claimed || undefined}>
        <p className="mark">Anatomy</p>
        <div className="welcome-badge" aria-hidden="true">
          {claimed ? (
            <svg viewBox="0 0 24 24">
              <path d="M5 12.5l4.2 4.2L19 7" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24">
              <rect x="9" y="3" width="6" height="11" rx="3" />
              <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
            </svg>
          )}
        </div>
        <h1>{claimed ? 'Claimed' : 'You have 5 free minutes of voice'}</h1>
        <p className="lead" role="status">
          {claimed
            ? `Your 5 minutes are ready. Tap the mic in the lab and talk to Mambo. Taking you to the lab in ${secondsLeft}s…`
            : 'Welcome to Anatomy Lab. Your account has been awarded 5 minutes of voice AI: talk to Mambo hands-free and it moves the model and answers out loud. Typed chat stays free.'}
        </p>
        {error ? (
          <p className="field-error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="onboarding-actions">
          {claimed ? (
            <button type="button" onClick={() => doneRef.current()}>
              Enter now
            </button>
          ) : (
            <button type="button" className="primary" disabled={stage === 'claiming'} onClick={() => void onClaim()}>
              {stage === 'claiming' ? 'Claiming…' : 'Claim 5 minutes'}
            </button>
          )}
        </div>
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
