import assert from 'node:assert/strict'
import test from 'node:test'
import { grantVoiceToken, handleVoiceToken } from '../../server/voice-token.ts'

function response() {
  const headers: Record<string, string> = {}
  let body = ''
  return {
    statusCode: 0,
    headers,
    setHeader(name: string, value: string) {
      headers[name] = value
    },
    end(payload: string) {
      body = payload
    },
    json() {
      return JSON.parse(body) as { error?: string; token?: string; expiresIn?: number }
    },
  }
}

test('a missing key refuses the voice token without calling Deepgram', async () => {
  const res = response()
  let granted = false
  await handleVoiceToken({ method: 'POST' }, res, '', async () => {
    granted = true
    return { access_token: 'should-not-run' }
  })
  assert.equal(granted, false)
  assert.equal(res.statusCode, 503)
  assert.match(res.json().error ?? '', /DEEPGRAM_API_KEY/)
})

test('a granted token is returned and the key stays on the server', async () => {
  const res = response()
  await handleVoiceToken({ method: 'POST' }, res, 'secret-key', async (key) => {
    assert.equal(key, 'secret-key')
    return { access_token: 'temporary-jwt', expires_in: 30 }
  })
  const body = res.json()
  assert.equal(res.statusCode, 200)
  assert.equal(body.token, 'temporary-jwt')
  assert.equal(body.expiresIn, 30)
  assert.equal(JSON.stringify(body).includes('secret-key'), false)
  assert.equal(res.headers['Cache-Control'], 'no-store')
})

test('a Deepgram failure becomes a 502 with its message', async () => {
  const res = response()
  await handleVoiceToken({ method: 'POST' }, res, 'secret-key', async () => {
    throw new Error('Insufficient permissions.')
  })
  assert.equal(res.statusCode, 502)
  assert.equal(res.json().error, 'Insufficient permissions.')
})

test('GET is not accepted', async () => {
  const res = response()
  await handleVoiceToken({ method: 'GET' }, res, 'secret-key')
  assert.equal(res.statusCode, 405)
})

test('a key without the Member role gets a message that says how to fix it', async () => {
  const realFetch = globalThis.fetch
  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ err_code: 'FORBIDDEN', err_msg: 'Insufficient permissions.' }), { status: 403 })) as typeof fetch
  try {
    await assert.rejects(grantVoiceToken('weak-key'), /Member role/)
  } finally {
    globalThis.fetch = realFetch
  }
})

test('a rejected key names DEEPGRAM_API_KEY', async () => {
  const realFetch = globalThis.fetch
  globalThis.fetch = (async () => new Response('{}', { status: 401 })) as typeof fetch
  try {
    await assert.rejects(grantVoiceToken('bad-key'), /DEEPGRAM_API_KEY/)
  } finally {
    globalThis.fetch = realFetch
  }
})
