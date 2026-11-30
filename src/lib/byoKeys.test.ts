import assert from 'node:assert/strict'
import test from 'node:test'
import { clearKeys, getKeys, setKeys, subscribeKeys } from './byoKeys.ts'
import { formatRemaining } from './voiceMeter.ts'

function trapStorage() {
  const touched: string[] = []
  const trap = new Proxy({}, { get: (_target, name) => (touched.push(String(name)), () => null) })
  Object.defineProperty(globalThis, 'localStorage', { value: trap, configurable: true })
  Object.defineProperty(globalThis, 'sessionStorage', { value: trap, configurable: true })
  return touched
}

test('keys are kept in memory and never touch browser storage', () => {
  const touched = trapStorage()
  let changes = 0
  const unsubscribe = subscribeKeys(() => {
    changes += 1
  })
  setKeys({ deepgram: '  dg-key  ' })
  setKeys({ together: 'tg-key' })
  assert.deepEqual(getKeys(), { deepgram: 'dg-key', together: 'tg-key' })
  setKeys({ deepgram: '' })
  assert.deepEqual(getKeys(), { deepgram: null, together: 'tg-key' })
  clearKeys()
  assert.deepEqual(getKeys(), { deepgram: null, together: null })
  unsubscribe()
  assert.equal(changes, 4)
  assert.deepEqual(touched, [])
})

test('remaining time reads as minutes and seconds', () => {
  assert.equal(formatRemaining(300), '5:00')
  assert.equal(formatRemaining(222.7), '3:42')
  assert.equal(formatRemaining(-4), '0:00')
})
