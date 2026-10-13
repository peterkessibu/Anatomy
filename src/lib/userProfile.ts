export const PROFILE_STORAGE_KEY = 'anatomy-lab.profile.v1'
export const PROFILE_VERSION = 1

export const ROLES = ['medical student', 'doctor', 'lecturer', 'nurse', 'other'] as const
export const GOALS = ['study', 'teaching', 'exam prep'] as const

export type Role = (typeof ROLES)[number]
export type Goal = (typeof GOALS)[number]

export type UserProfile = {
  email: string
  name: string
  role: Role
  institution: string
  yearOrSpecialty: string
  goal: Goal
}

export const ROLE_CHOICES: { value: Role; label: string }[] = [
  { value: 'medical student', label: 'Medical student' },
  { value: 'doctor', label: 'Doctor' },
  { value: 'lecturer', label: 'Lecturer' },
  { value: 'nurse', label: 'Nurse' },
  { value: 'other', label: 'Other' },
]

export const GOAL_CHOICES: { value: Goal; label: string }[] = [
  { value: 'study', label: 'Study' },
  { value: 'teaching', label: 'Teaching' },
  { value: 'exam prep', label: 'Exam prep' },
]

export function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value)
}

export function isGoal(value: string): value is Goal {
  return (GOALS as readonly string[]).includes(value)
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateEmail(value: string): string | null {
  const email = value.trim()
  if (!email) return 'Enter an email address.'
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) return 'That email does not look valid.'
  return null
}

export type ProfileInput = {
  email: string
  name: string
  role: string
  institution: string
  yearOrSpecialty: string
  goal: string
}

export type ProfileField = keyof ProfileInput
export type FieldErrors = Partial<Record<ProfileField, string>>

export function validateProfile(input: ProfileInput): { ok: true; profile: UserProfile } | { ok: false; errors: FieldErrors } {
  const errors: FieldErrors = {}
  const email = input.email.trim()
  const emailError = validateEmail(email)
  if (emailError) errors.email = emailError

  const name = input.name.trim()
  if (!name) errors.name = 'Enter your name.'
  else if (name.length > 80) errors.name = 'Use 80 characters or fewer.'

  const role = input.role.trim()
  if (!isRole(role)) errors.role = 'Choose a role.'

  const institution = input.institution.trim()
  if (!institution) errors.institution = 'Enter an institution.'
  else if (institution.length > 120) errors.institution = 'Use 120 characters or fewer.'

  const yearOrSpecialty = input.yearOrSpecialty.trim()
  if (yearOrSpecialty.length > 80) errors.yearOrSpecialty = 'Use 80 characters or fewer.'

  const goal = input.goal.trim()
  if (!isGoal(goal)) errors.goal = 'Choose a goal.'

  if (Object.keys(errors).length > 0 || !isRole(role) || !isGoal(goal)) {
    return { ok: false, errors }
  }

  return {
    ok: true,
    profile: { email, name, role, institution, yearOrSpecialty, goal },
  }
}

export function greetingName(name: string): string {
  const first = name.trim().split(/\s+/)[0] ?? ''
  return first.slice(0, 24)
}

export function learnerContext(role: string | undefined): string {
  if (!role || !isRole(role)) return ''
  return `The learner is a ${role}.`
}
