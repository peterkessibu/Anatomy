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

export function validatePassword(value: string): string | null {
  if (value.length < 8) return 'Use at least 8 characters.'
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

export type RemoteProfile = {
  email: string
  fullName: string
  role: string
  institution: string
  yearOrSpecialty: string | null
  goal: string
}

export type RemoteAccount = {
  email: string
  profile: RemoteProfile | null
}

export function profileFromRemote(account: RemoteAccount): UserProfile | null {
  const row = account.profile
  if (!row) return null
  const parsed = validateProfile({
    email: row.email || account.email,
    name: row.fullName,
    role: row.role,
    institution: row.institution,
    yearOrSpecialty: row.yearOrSpecialty ?? '',
    goal: row.goal,
  })
  return parsed.ok ? parsed.profile : null
}

export function profileArgs(profile: UserProfile): {
  fullName: string
  role: Role
  institution: string
  goal: Goal
  yearOrSpecialty?: string
} {
  const yearOrSpecialty = profile.yearOrSpecialty.trim()
  return {
    fullName: profile.name,
    role: profile.role,
    institution: profile.institution,
    goal: profile.goal,
    ...(yearOrSpecialty ? { yearOrSpecialty } : {}),
  }
}

type StoredProfile = {
  version: number
  profile: unknown
}

export function browserStorage(): Storage | null {
  try {
    if (typeof localStorage === 'undefined') return null
    const probe = 'anatomy-lab.profile.probe'
    localStorage.setItem(probe, '1')
    localStorage.removeItem(probe)
    return localStorage
  } catch {
    return null
  }
}

function readProfile(value: unknown): UserProfile | null {
  if (!value || typeof value !== 'object') return null
  const record = value as Record<string, unknown>
  const input: ProfileInput = {
    email: typeof record.email === 'string' ? record.email : '',
    name: typeof record.name === 'string' ? record.name : '',
    role: typeof record.role === 'string' ? record.role : '',
    institution: typeof record.institution === 'string' ? record.institution : '',
    yearOrSpecialty: typeof record.yearOrSpecialty === 'string' ? record.yearOrSpecialty : '',
    goal: typeof record.goal === 'string' ? record.goal : '',
  }
  const parsed = validateProfile(input)
  return parsed.ok ? parsed.profile : null
}

export function loadProfile(storage: Storage | null = browserStorage()): UserProfile | null {
  if (!storage) return null
  try {
    const raw = storage.getItem(PROFILE_STORAGE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return null
    const stored = parsed as StoredProfile
    if (stored.version !== PROFILE_VERSION) return null
    return readProfile(stored.profile)
  } catch {
    return null
  }
}

export function saveProfile(profile: UserProfile, storage: Storage | null = browserStorage()): boolean {
  if (!storage) return false
  try {
    const envelope: StoredProfile = { version: PROFILE_VERSION, profile }
    storage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(envelope))
    return true
  } catch {
    return false
  }
}

export function clearProfile(storage: Storage | null = browserStorage()): void {
  if (!storage) return
  try {
    storage.removeItem(PROFILE_STORAGE_KEY)
  } catch {
    // Storage can throw in private mode. Signing out still clears memory.
  }
}
