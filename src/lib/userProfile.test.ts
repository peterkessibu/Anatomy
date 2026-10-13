import assert from 'node:assert/strict'
import test from 'node:test'
import { validateEmail } from './userProfile.ts'

test('an email is required and must look like an address', () => {
  assert.equal(validateEmail(''), 'Enter an email address.')
  assert.equal(validateEmail('   '), 'Enter an email address.')
  assert.equal(validateEmail('ada'), 'That email does not look valid.')
  assert.equal(validateEmail('ada@lab'), 'That email does not look valid.')
  assert.equal(validateEmail('ada lab@school.edu'), 'That email does not look valid.')
  assert.equal(validateEmail('ada@school.edu'), null)
  assert.equal(validateEmail('  Ada@School.edu  '), null)
})
