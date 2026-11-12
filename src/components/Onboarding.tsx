import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import type { PasswordReset, PasswordSignIn } from '../lib/userProfileContext.ts'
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
  passwordReset?: PasswordReset | null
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
  passwordReset = null,
  detailsOnly = false,
  stored = 'device',
}: OnboardingProps) {
  const [step, setStep] = useState<1 | 2>(detailsOnly ? 2 : 1)
  const [flow, setFlow] = useState<'signIn' | 'signUp'>(initialAuthFlow)
  const [email, setEmail] = useState(initial?.email || emailProp)
  const [password, setPassword] = useState('')
  const [resetting, setResetting] = useState(false)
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

  if (resetting && passwordReset && step === 1) {
    return (
      <ForgotPassword
        email={email}
        onEmailChange={setEmail}
        reset={passwordReset}
        onBack={() => {
          setResetting(false)
          setFlow('signIn')
          setFormError(null)
        }}
      />
    )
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
                <PasswordInput
                  value={password}
                  autoComplete={flow === 'signUp' ? 'new-password' : 'current-password'}
                  invalid={Boolean(passwordError)}
                  onChange={setPassword}
                />
              </Field>
            ) : null}
            {account && passwordReset && flow === 'signIn' ? (
              <p className="auth-aside">
                <button
                  type="button"
                  className="text-link"
                  disabled={busy}
                  onClick={() => {
                    setResetting(true)
                    setFormError(null)
                    setPasswordError(null)
                  }}
                >
                  Forgot password?
                </button>
              </p>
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

function PasswordInput({
  value,
  onChange,
  autoComplete,
  invalid,
  name = 'password',
}: {
  value: string
  onChange: (value: string) => void
  autoComplete: string
  invalid?: boolean
  name?: string
}) {
  const [visible, setVisible] = useState(false)
  return (
    <div className="password-field">
      <input
        type={visible ? 'text' : 'password'}
        name={name}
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

function ForgotPassword({
  email,
  onEmailChange,
  reset,
  onBack,
}: {
  email: string
  onEmailChange: (value: string) => void
  reset: PasswordReset
  onBack: () => void
}) {
  const [stage, setStage] = useState<'request' | 'confirm'>('request')
  const [code, setCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [errors, setErrors] = useState<{ email?: string; code?: string; password?: string }>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const sendCode = async () => {
    const emailError = validateEmail(email)
    if (emailError) {
      setErrors({ email: emailError })
      return
    }
    setErrors({})
    setFormError(null)
    setBusy(true)
    const message = await reset.request(email)
    setBusy(false)
    if (message) {
      setFormError(message)
      return
    }
    setStage('confirm')
    setNotice(`We sent a code to ${email.trim()}. It expires in 15 minutes.`)
  }

  const confirm = async () => {
    const next = {
      code: code.trim() ? undefined : 'Enter the code from the email.',
      password: validatePassword(newPassword) ?? undefined,
    }
    if (next.code || next.password) {
      setErrors(next)
      return
    }
    setErrors({})
    setFormError(null)
    setBusy(true)
    const message = await reset.confirm({ email, code, newPassword })
    setBusy(false)
    if (message) setFormError(message)
  }

  return (
    <main className="onboarding">
      <form
        className="onboarding-card"
        onSubmit={(event) => {
          event.preventDefault()
          void (stage === 'request' ? sendCode() : confirm())
        }}
      >
        <p className="mark">Anatomy</p>
        <p className="step-count">{stage === 'request' ? 'Reset password' : 'Choose a new password'}</p>
        <h1>{stage === 'request' ? 'Forgot password' : 'Check your email'}</h1>
        <p className="lead">
          {stage === 'request'
            ? 'Enter the email for your account and we will send you a reset code.'
            : 'Enter the code we emailed you, then pick a new password. You will be signed in.'}
        </p>
        {stage === 'request' ? (
          <Field label="Email" error={errors.email}>
            <input
              type="email"
              name="email"
              autoComplete="email"
              inputMode="email"
              autoFocus
              value={email}
              aria-invalid={errors.email ? true : undefined}
              onChange={(event) => onEmailChange(event.target.value)}
            />
          </Field>
        ) : (
          <>
            {notice ? (
              <p className="auth-notice" role="status">
                {notice}
              </p>
            ) : null}
            <Field label="Reset code" error={errors.code}>
              <input
                name="code"
                autoComplete="one-time-code"
                inputMode="numeric"
                autoFocus
                value={code}
                aria-invalid={errors.code ? true : undefined}
                onChange={(event) => setCode(event.target.value)}
              />
            </Field>
            <Field label="New password" hint="At least 8 characters" error={errors.password}>
              <PasswordInput
                name="new-password"
                value={newPassword}
                autoComplete="new-password"
                invalid={Boolean(errors.password)}
                onChange={setNewPassword}
              />
            </Field>
          </>
        )}
        {formError ? (
          <p className="field-error" role="alert">
            {formError}
          </p>
        ) : null}
        <div className="onboarding-actions">
          {stage === 'confirm' ? (
            <button type="button" disabled={busy} onClick={() => void sendCode()}>
              Resend code
            </button>
          ) : null}
          <button type="button" disabled={busy} onClick={onBack}>
            Back to sign in
          </button>
          <button type="submit" className="primary" disabled={busy}>
            {busy ? 'Please wait…' : stage === 'request' ? 'Send code' : 'Reset password'}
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
