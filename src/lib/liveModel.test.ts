import assert from 'node:assert/strict'
import test from 'node:test'
import { LIVE_MODEL, liveTokenConfig } from './liveModel.ts'

test('the live token locks the native-audio model and leaves the key out', () => {
  const now = Date.parse('2026-10-12T12:00:00.000Z')
  const config = liveTokenConfig(now)
  assert.equal(config.liveConnectConstraints.model, LIVE_MODEL)
  assert.equal(LIVE_MODEL, 'gemini-3.8-live')
  assert.deepEqual(config.liveConnectConstraints.config.responseModalities, ['AUDIO'])
  assert.equal(config.uses, 1)
  assert.equal(config.expireTime, '2026-10-12T12:30:00.000Z')
  assert.equal(config.newSessionExpireTime, '2026-10-12T12:01:00.000Z')
  assert.equal(JSON.stringify(config).includes('GEMINI_API_KEY'), false)
  assert.equal('apiKey' in config, false)
})
