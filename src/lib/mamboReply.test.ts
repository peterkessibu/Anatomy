import assert from 'node:assert/strict'
import test from 'node:test'
import { MAMBO_CLICK_LINES, mamboReply, nextMamboLine } from './mamboReply.ts'

test('a click cycles Mambo through a short script', () => {
  const first = nextMamboLine(-1)
  assert.equal(first.line, MAMBO_CLICK_LINES[0])
  const wrapped = nextMamboLine(MAMBO_CLICK_LINES.length - 1)
  assert.equal(wrapped.index, 0)
})

test('the typed demo answers without calling a model', () => {
  assert.match(mamboReply(''), /dissect the heart/)
  assert.match(mamboReply('Mambo, dissect the heart'), /middle mediastinum/)
  assert.match(mamboReply('go deeper'), /skin, fascia, muscle/)
  assert.match(mamboReply('hey mambo'), /I'm here/)
  assert.match(mamboReply('what is the spleen'), /Try “Mambo, dissect the heart.”/)
})
