import assert from 'node:assert/strict'
import test from 'node:test'
import { findPart, lookupParts, missingSpeech, voiceParts } from './voiceParts.ts'

const parts = voiceParts()

test('heart resolves on the full-body pack', () => {
  const heart = findPart('the heart', parts, 'full')
  assert.equal(heart?.id, 'heart')
  assert.equal(heart?.hasModel, true)
})

test('a chamber that lives on the heart pack is found from the full body', () => {
  const atrium = findPart('right atrium', parts, 'full')
  assert.equal(atrium?.id, 'hv_right_atrium')
  assert.equal(atrium?.packId, 'heart')
})

test('ear alone matches both sides', () => {
  const matches = lookupParts('ear', parts, 'full')
  assert.ok(matches.length > 1)
  assert.equal(findPart('ear', parts, 'full'), null)
})

test('the labyrinth is a known gap, not a guessed ear', () => {
  assert.match(missingSpeech('cochlea') ?? '', /No inner-ear model/)
  assert.equal(missingSpeech('heart'), null)
})
