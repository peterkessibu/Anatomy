import assert from 'node:assert/strict'
import test from 'node:test'
import { clientCalls, parseArgs } from './agentSession.ts'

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
