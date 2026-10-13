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
