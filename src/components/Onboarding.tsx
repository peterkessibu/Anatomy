import { useState, type FormEvent, type ReactNode } from 'react'
import {
  GOAL_CHOICES,
  ROLE_CHOICES,
  validateEmail,
  validateProfile,
  type FieldErrors,
  type UserProfile,
} from '../lib/userProfile.ts'

type OnboardingProps = {
  initial?: UserProfile | null
  onSave: (profile: UserProfile) => void
  onCancel?: () => void
}

type Choice = { value: string; label: string }

export function Onboarding({ initial = null, onSave, onCancel }: OnboardingProps) {
  const [step, setStep] = useState<1 | 2>(1)
  const [email, setEmail] = useState(initial?.email ?? '')
  const [name, setName] = useState(initial?.name ?? '')
  const [role, setRole] = useState(initial?.role ?? '')
  const [institution, setInstitution] = useState(initial?.institution ?? '')
  const [yearOrSpecialty, setYearOrSpecialty] = useState(initial?.yearOrSpecialty ?? '')
  const [goal, setGoal] = useState(initial?.goal ?? '')
  const [errors, setErrors] = useState<FieldErrors>({})

  const continueEmail = (event: FormEvent) => {
    event.preventDefault()
    const emailError = validateEmail(email)
    if (emailError) {
      setErrors({ email: emailError })
      return
    }
    setErrors({})
    setStep(2)
  }

  const finish = (event: FormEvent) => {
    event.preventDefault()
    const result = validateProfile({ email, name, role, institution, yearOrSpecialty, goal })
    if (!result.ok) {
      setErrors(result.errors)
      if (result.errors.email) setStep(1)
      return
    }
    onSave(result.profile)
  }

  return (
    <main className="onboarding">
      <form className="onboarding-card" onSubmit={step === 1 ? continueEmail : finish}>
        <p className="mark">Anatomy</p>
        <p className="step-count">Step {step} of 2</p>
        <h1>{step === 1 ? 'Welcome' : 'About you'}</h1>
        <p className="lead">
          {step === 1
            ? 'Your details stay in this browser. Nothing is sent to a server.'
            : 'This stays on this device. You can change it later.'}
        </p>
        {step === 1 ? (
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
        <div className="onboarding-actions">
          {step === 2 ? (
            <button type="button" onClick={() => setStep(1)}>
              Back
            </button>
          ) : null}
          {onCancel ? (
            <button type="button" onClick={onCancel}>
              Back to the lab
            </button>
          ) : null}
          <button type="submit" className="primary">
            {step === 1 ? 'Continue' : 'Enter the lab'}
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
