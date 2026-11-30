import assert from 'node:assert/strict'
import test from 'node:test'
import { clientCalls, parseArgs, setVoiceTokenSource, voiceCredential } from './agentSession.ts'
import { clearKeys, setKeys } from './byoKeys.ts'

test("the user's Deepgram key opens the socket directly and is not metered", async () => {
  let asked = 0
  setVoiceTokenSource(async () => {
    asked += 1
    return 'server-token'
  })
  setKeys({ deepgram: 'own-key' })
  assert.deepEqual(await voiceCredential(), { protocols: ['token', 'own-key'], metered: false })
  assert.equal(asked, 0)
  clearKeys()
  assert.deepEqual(await voiceCredential(), { protocols: ['bearer', 'server-token'], metered: true })
  assert.equal(asked, 1)
})

test('function arguments arrive as a JSON string', () => {
  assert.deepEqual(parseArgs('{"part":"heart","depth":"deep"}'), { part: 'heart', depth: 'deep' })
  assert.deepEqual(parseArgs(''), {})
  assert.deepEqual(parseArgs('not json'), {})
  assert.deepEqual(parseArgs('[1,2]'), {})
})

test('only client-side calls with an id and a name run in the browser', () => {
  const calls = clientCalls({
    type: 'FunctionCallRequest',
    functions: [
      { id: 'fc_1', name: 'dissect', arguments: '{"part":"heart"}', client_side: true },
      { id: 'fc_2', name: 'lookup', arguments: '{}', client_side: false },
      { name: 'reset', arguments: '{}', client_side: true },
    ],
  })
  assert.deepEqual(calls, [{ id: 'fc_1', name: 'dissect', args: { part: 'heart' } }])
})
