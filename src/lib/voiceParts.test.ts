import assert from 'node:assert/strict'
import test from 'node:test'
import { findPart, lookupParts, missingSpeech, type VoicePart } from './voiceParts.ts'

const parts: VoicePart[] = [
  { id: 'heart', name: 'Heart', packId: 'full', system: 'organ', hasModel: true },
  { id: 'spleen', name: 'Spleen', packId: 'full', system: 'organ', hasModel: true },
  { id: 'ear_left', name: 'Left ear', packId: 'full', system: 'organ', hasModel: true },
  { id: 'ear_right', name: 'Right ear', packId: 'full', system: 'organ', hasModel: true },
  { id: 'hv_right_atrium', name: 'Right atrium', packId: 'heart', system: 'organ', hasModel: true },
]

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
  assert.equal(matches.length, 2)
  assert.equal(findPart('ear', parts, 'full'), null)
})

test('a structure shared by the full body and a body section is not ambiguous', () => {
  const shared: VoicePart[] = [
    { id: 'pectoralis_major', name: 'Pectoralis major', packId: 'full', system: 'muscle', hasModel: true },
    { id: 'pectoralis_major', name: 'Pectoralis major', packId: 'thorax', system: 'muscle', hasModel: true },
  ]
  assert.equal(findPart('pectoralis', shared, 'skull')?.packId, 'full')
  assert.equal(findPart('pectoralis', shared, 'thorax')?.packId, 'thorax')
  assert.equal(findPart('pectoralis major', shared, 'thorax')?.packId, 'thorax')
})

test('the labyrinth is a known gap, not a guessed ear', () => {
  assert.match(missingSpeech('cochlea') ?? '', /No inner-ear model/)
  assert.equal(missingSpeech('heart'), null)
})
