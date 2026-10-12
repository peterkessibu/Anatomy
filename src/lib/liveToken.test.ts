import assert from 'node:assert/strict'
import test from 'node:test'
import { handleLiveToken } from '../../server/live-token.ts'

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
      return JSON.parse(body) as { error?: string; token?: string; model?: string }
    },
  }
}

test('a missing key refuses the live token without calling Gemini', async () => {
  const res = response()
  let minted = false
  await handleLiveToken({ method: 'POST' }, res, '', async () => {
    minted = true
    return { name: 'should-not-run' }
  })
  assert.equal(minted, false)
  assert.equal(res.statusCode, 503)
  assert.match(res.json().error ?? '', /GEMINI_API_KEY/)
  assert.equal(JSON.stringify(res.json()).includes('AIza'), false)
})

test('a minted token is returned and the key stays on the server', async () => {
  const res = response()
  await handleLiveToken({ method: 'POST' }, res, 'secret-key', async (key) => {
    assert.equal(key, 'secret-key')
    return { name: 'ephemeral-token' }
  })
  const body = res.json()
  assert.equal(res.statusCode, 200)
  assert.equal(body.token, 'ephemeral-token')
  assert.equal(body.model, 'gemini-3.8-live')
  assert.equal(JSON.stringify(body).includes('secret-key'), false)
})

test('GET is not accepted', async () => {
  const res = response()
  await handleLiveToken({ method: 'GET' }, res, 'secret-key')
  assert.equal(res.statusCode, 405)
})
