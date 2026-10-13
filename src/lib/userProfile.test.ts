import assert from 'node:assert/strict'
import test from 'node:test'
import { greetingName, learnerContext, validateEmail, validateProfile } from './userProfile.ts'

test('an email is required and must look like an address', () => {
  assert.equal(validateEmail(''), 'Enter an email address.')
  assert.equal(validateEmail('   '), 'Enter an email address.')
  assert.equal(validateEmail('ada'), 'That email does not look valid.')
  assert.equal(validateEmail('ada@lab'), 'That email does not look valid.')
  assert.equal(validateEmail('ada lab@school.edu'), 'That email does not look valid.')
  assert.equal(validateEmail('ada@school.edu'), null)
  assert.equal(validateEmail('  Ada@School.edu  '), null)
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
