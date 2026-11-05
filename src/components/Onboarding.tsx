import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import type { PasswordSignIn } from '../lib/userProfileContext.ts'
import {
  GOAL_CHOICES,
  ROLE_CHOICES,
  validateEmail,
  validatePassword,
  validateProfile,
  type FieldErrors,
  type UserProfile,
} from '../lib/userProfile.ts'

type OnboardingProps = {
  initial?: UserProfile | null
  email?: string
  onSave: (profile: UserProfile) => void | Promise<boolean | void>
  onCancel?: () => void
  account?: ((input: PasswordSignIn) => Promise<string | null>) | null
  detailsOnly?: boolean
  stored?: 'device' | 'account'
}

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

type Choice = { value: string; label: string }

function initialAuthFlow(): 'signIn' | 'signUp' {
  try {
    return sessionStorage.getItem('anatomy-lab.auth-flow') === 'signIn' ? 'signIn' : 'signUp'
  } catch {
    return 'signUp'
  }
}

export function Onboarding({
  initial = null,
  email: emailProp = '',
  onSave,
  onCancel,
  account = null,
  detailsOnly = false,
  stored = 'device',
}: OnboardingProps) {
  const [step, setStep] = useState<1 | 2>(detailsOnly ? 2 : 1)
  const [flow, setFlow] = useState<'signIn' | 'signUp'>(initialAuthFlow)
  const [email, setEmail] = useState(initial?.email || emailProp)
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [name, setName] = useState(initial?.name ?? '')
  const [role, setRole] = useState(initial?.role ?? '')
  const [institution, setInstitution] = useState(initial?.institution ?? '')
  const [yearOrSpecialty, setYearOrSpecialty] = useState(initial?.yearOrSpecialty ?? '')
  const [goal, setGoal] = useState(initial?.goal ?? '')
  const [errors, setErrors] = useState<FieldErrors>({})

  useEffect(() => {
    if (detailsOnly) setStep(2)
  }, [detailsOnly])

  useEffect(() => {
    if (!email && (initial?.email || emailProp)) setEmail(initial?.email || emailProp)
  }, [email, emailProp, initial])

  const continueEmail = async (event: FormEvent) => {
    event.preventDefault()
    const emailError = validateEmail(email)
    const nextPasswordError = account ? validatePassword(password) : null
    if (emailError || nextPasswordError) {
      setErrors({ email: emailError ?? undefined })
      setPasswordError(nextPasswordError)
      return
    }
    setErrors({})
    setPasswordError(null)
    setFormError(null)
    if (!account) {
      setStep(2)
      return
    }
    setBusy(true)
    const message = await account({ email, password, flow })
    setBusy(false)
    if (message) setFormError(message)
  }

  const finish = async (event: FormEvent) => {
    event.preventDefault()
    const result = validateProfile({ email, name, role, institution, yearOrSpecialty, goal })
    if (!result.ok) {
      setErrors(result.errors)
      if (result.errors.email && !detailsOnly) setStep(1)
      if (result.errors.email && detailsOnly) setFormError(result.errors.email)
      return
    }
    setBusy(true)
    const saved = await onSave(result.profile)
    setBusy(false)
    if (saved === false) setFormError('Could not save your profile. Try again.')
  }

  return (
    <main className="onboarding">
      <form className="onboarding-card" onSubmit={step === 1 ? continueEmail : finish}>
        <p className="mark">Anatomy</p>
        <p className="step-count">Step {step} of 2</p>
        <h1>{step === 1 ? 'Welcome' : 'About you'}</h1>
        <p className="lead">
          {step === 1
            ? account
              ? flow === 'signIn'
                ? 'Sign in with the email and password for your lab.'
                : 'Create an account with your email. Your profile is saved with it.'
              : 'Your details stay in this browser. Nothing is sent to a server.'
            : stored === 'account'
              ? 'This is saved with your account. You can change it later.'
              : 'This stays on this device. You can change it later.'}
        </p>
        {step === 1 ? (
          <>
            <Field label="Email" error={errors.email}>
              <input
                type="email"
                name="email"
                autoComplete="email"
                inputMode="email"
                autoFocus
                value={email}
                aria-invalid={errors.email ? true : undefined}
                onChange={(event) => setEmail(event.target.value)}
              />
            </Field>
            {account ? (
              <Field label="Password" error={passwordError ?? undefined}>
                <div className="password-field">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    autoComplete={flow === 'signUp' ? 'new-password' : 'current-password'}
                    value={password}
                    aria-invalid={passwordError ? true : undefined}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    title={showPassword ? 'Hide password' : 'Show password'}
                    onClick={(event) => {
                      // The field sits inside a label; keep the click from refocusing the input oddly.
                      event.preventDefault()
                      setShowPassword((value) => !value)
                    }}
                  >
                    <svg viewBox="0 0 20 20" aria-hidden="true">
                      <path d="M1.8 10S4.8 4.5 10 4.5 18.2 10 18.2 10 15.2 15.5 10 15.5 1.8 10 1.8 10Z" />
                      <circle cx="10" cy="10" r="2.6" />
                      {showPassword ? <path d="M3.5 16.5 16.5 3.5" /> : null}
                    </svg>
                  </button>
                </div>
              </Field>
            ) : null}
          </>
        ) : (
          <>
            <Field label="Full name" error={errors.name}>
              <input
                name="name"
                autoComplete="name"
                autoFocus
                value={name}
                aria-invalid={errors.name ? true : undefined}
                onChange={(event) => setName(event.target.value)}
              />
            </Field>
            <ChoiceGroup label="Role" name="role" value={role} choices={ROLE_CHOICES} error={errors.role} onChange={setRole} />
            <Field label="Institution" error={errors.institution}>
              <input
                name="institution"
                autoComplete="organization"
                value={institution}
                aria-invalid={errors.institution ? true : undefined}
                onChange={(event) => setInstitution(event.target.value)}
              />
            </Field>
            <Field label="Year or specialty" hint="Optional" error={errors.yearOrSpecialty}>
              <input
                name="year"
                value={yearOrSpecialty}
                placeholder="Year 2, or cardiology"
                aria-invalid={errors.yearOrSpecialty ? true : undefined}
                onChange={(event) => setYearOrSpecialty(event.target.value)}
              />
            </Field>
            <ChoiceGroup label="Primary goal" name="goal" value={goal} choices={GOAL_CHOICES} error={errors.goal} onChange={setGoal} />
          </>
        )}
        {formError ? (
          <p className="field-error" role="alert">
            {formError}
          </p>
        ) : null}
        <div className="onboarding-actions">
          {step === 2 && !detailsOnly ? (
            <button type="button" onClick={() => setStep(1)} disabled={busy}>
              Back
            </button>
          ) : null}
          {step === 1 && account ? (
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
          ) : null}
          {onCancel ? (
            <button type="button" onClick={onCancel} disabled={busy}>
              Back to the lab
            </button>
          ) : null}
          <button type="submit" className="primary" disabled={busy}>
            {step === 1 ? (account && flow === 'signIn' ? 'Sign in' : 'Continue') : 'Enter the lab'}
          </button>
        </div>
      </form>
    </main>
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

function ChoiceGroup({
  label,
  name,
  value,
  choices,
  error,
  onChange,
}: {
  label: string
  name: string
  value: string
  choices: readonly Choice[]
  error?: string
  onChange: (value: string) => void
}) {
  return (
    <fieldset>
      <legend>{label}</legend>
      <div className="choice-row">
        {choices.map((choice) => (
          <label key={choice.value}>
            <input
              type="radio"
              name={name}
              value={choice.value}
              checked={value === choice.value}
              onChange={() => onChange(choice.value)}
            />
            <span>{choice.label}</span>
          </label>
        ))}
      </div>
      {error ? (
        <p className="field-error" role="alert">
          {error}
        </p>
      ) : null}
    </fieldset>
  )
}
