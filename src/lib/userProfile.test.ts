import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { UserProfileProvider, useUserProfile } from './userProfileContext.ts'
import {
  PROFILE_STORAGE_KEY,
  clearProfile,
  greetingName,
  learnerContext,
  loadProfile,
  profileArgs,
  profileFromRemote,
  saveProfile,
  validateEmail,
  validatePassword,
  validateProfile,
  type UserProfile,
} from './userProfile.ts'

test('an email is required and must look like an address', () => {
  assert.equal(validateEmail(''), 'Enter an email address.')
  assert.equal(validateEmail('   '), 'Enter an email address.')
  assert.equal(validateEmail('ada'), 'That email does not look valid.')
  assert.equal(validateEmail('ada@lab'), 'That email does not look valid.')
  assert.equal(validateEmail('ada lab@school.edu'), 'That email does not look valid.')
  assert.equal(validateEmail('ada@school.edu'), null)
  assert.equal(validateEmail('  Ada@School.edu  '), null)
  assert.equal(validatePassword(''), 'Use at least 8 characters.')
  assert.equal(validatePassword('short'), 'Use at least 8 characters.')
  assert.equal(validatePassword('long-enough'), null)
})

const complete = {
  email: 'ada@school.edu',
  name: 'Ada Lovelace',
  role: 'medical student',
  institution: 'St. Elsewhere',
  yearOrSpecialty: '',
  goal: 'exam prep',
}

test('the details step requires name, role, institution, and goal', () => {
  const missing = validateProfile({ ...complete, name: ' ', role: '', institution: '', goal: 'clinic' })
  assert.equal(missing.ok, false)
  if (missing.ok) return
  assert.equal(missing.errors.name, 'Enter your name.')
  assert.equal(missing.errors.role, 'Choose a role.')
  assert.equal(missing.errors.institution, 'Enter an institution.')
  assert.equal(missing.errors.goal, 'Choose a goal.')
})

test('year or specialty can be left blank', () => {
  const saved = validateProfile(complete)
  assert.equal(saved.ok, true)
  if (!saved.ok) return
  assert.equal(saved.profile.yearOrSpecialty, '')
  assert.equal(saved.profile.email, 'ada@school.edu')
  assert.equal(saved.profile.role, 'medical student')
  assert.equal(greetingName(saved.profile.name), 'Ada')
  assert.equal(learnerContext(saved.profile.role), 'The learner is a medical student.')
  assert.equal(learnerContext('surgeon'), '')
})

class MemoryStorage implements Storage {
  private readonly items = new Map<string, string>()
  get length() {
    return this.items.size
  }
  clear() {
    this.items.clear()
  }
  getItem(key: string) {
    return this.items.get(key) ?? null
  }
  key(index: number) {
    return [...this.items.keys()][index] ?? null
  }
  removeItem(key: string) {
    this.items.delete(key)
  }
  setItem(key: string, value: string) {
    this.items.set(key, value)
  }
}

function sampleProfile(): UserProfile {
  const parsed = validateProfile(complete)
  if (!parsed.ok) throw new Error('sample profile')
  return parsed.profile
}

test('a profile round-trips through storage and can be cleared', () => {
  const storage = new MemoryStorage()
  const profile = sampleProfile()
  assert.equal(saveProfile(profile, storage), true)
  assert.deepEqual(loadProfile(storage), profile)
  const raw = storage.getItem(PROFILE_STORAGE_KEY)
  assert.equal(raw?.includes('"version":1'), true)
  clearProfile(storage)
  assert.equal(loadProfile(storage), null)
  assert.equal(storage.getItem(PROFILE_STORAGE_KEY), null)
})

test('corrupt JSON, the wrong version, and a bad role are ignored', () => {
  const storage = new MemoryStorage()
  storage.setItem(PROFILE_STORAGE_KEY, '{')
  assert.equal(loadProfile(storage), null)
  storage.setItem(PROFILE_STORAGE_KEY, JSON.stringify({ version: 2, profile: sampleProfile() }))
  assert.equal(loadProfile(storage), null)
  storage.setItem(
    PROFILE_STORAGE_KEY,
    JSON.stringify({ version: 1, profile: { ...sampleProfile(), role: 'surgeon' } }),
  )
  assert.equal(loadProfile(storage), null)
})

test('missing storage does not throw', () => {
  assert.equal(loadProfile(null), null)
  assert.equal(saveProfile(sampleProfile(), null), false)
  clearProfile(null)
})

function ProfileEmail() {
  const { profile } = useUserProfile()
  return createElement('p', null, profile?.email ?? 'none')
}

test('the provider shows a saved profile and skips a blank store', () => {
  const storage = new MemoryStorage()
  const empty = renderToString(createElement(UserProfileProvider, { storage }, createElement(ProfileEmail)))
  assert.match(empty, /none/)
  saveProfile(sampleProfile(), storage)
  const filled = renderToString(createElement(UserProfileProvider, { storage }, createElement(ProfileEmail)))
  assert.match(filled, /ada@school.edu/)
})

test('a remote account maps onto the local profile shape', () => {
  assert.equal(profileFromRemote({ email: 'ada@school.edu', profile: null }), null)
  const mapped = profileFromRemote({
    email: 'ada@school.edu',
    profile: {
      email: 'ada@school.edu',
      fullName: 'Ada Lovelace',
      role: 'medical student',
      institution: 'St. Elsewhere',
      yearOrSpecialty: null,
      goal: 'exam prep',
    },
  })
  assert.deepEqual(mapped, { ...complete, email: 'ada@school.edu', name: 'Ada Lovelace', yearOrSpecialty: '' })
  assert.deepEqual(profileArgs(sampleProfile()), {
    fullName: 'Ada Lovelace',
    role: 'medical student',
    institution: 'St. Elsewhere',
    goal: 'exam prep',
  })
})

test('useUserProfile requires the provider', () => {
  assert.throws(() => renderToString(createElement(ProfileEmail)), /UserProfileProvider/)
})
