import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createHoverOffer, offerLine } from './hoverOffer.ts'

test('a part is offered once, and offers are spaced out', () => {
  const offer = createHoverOffer(9000)
  assert.equal(offer.canOffer('heart', 0), true)
  offer.record('heart', 0)
  assert.equal(offer.canOffer('heart', 20_000), false)
  assert.equal(offer.canOffer('aorta', 4000), false)
  assert.equal(offer.canOffer('aorta', 9000), true)
})

test('an offer that was not spoken does not use up the part', () => {
  const offer = createHoverOffer(9000)
  assert.equal(offer.canOffer('heart', 0), true)
  assert.equal(offer.canOffer('heart', 10), true)
})

test('a new session can offer the same part again', () => {
  const offer = createHoverOffer(9000)
  offer.record('heart', 0)
  offer.reset()
  assert.equal(offer.canOffer('heart', 1), true)
})

test('the spoken offer names the part', () => {
  assert.equal(offerLine('Left Ventricle'), "That's the left ventricle. Want me to tell you more about it?")
})
