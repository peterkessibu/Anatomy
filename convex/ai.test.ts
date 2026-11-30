/// <reference types="vite/client" />
import { convexTest } from 'convex-test'
import { afterEach, expect, test, vi } from 'vitest'
import schema from './schema'

const modules = import.meta.glob('./**/*.ts')

const question = JSON.stringify({ messages: [{ role: 'user', content: 'What is the femur?' }], context: {} })

async function asUser(t: ReturnType<typeof convexTest>) {
  const userId = await t.run(async (ctx) => ctx.db.insert('users', { email: 'ada@school.edu' }))
  return t.withIdentity({ subject: `${userId}|session` })
}

/** A Together streaming response, as server-sent events. */
function sse(...texts: string[]) {
  const events = texts.map((text) => `data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}\n\n`)
  return new Response(events.join('') + 'data: [DONE]\n\n', { headers: { 'Content-Type': 'text/event-stream' } })
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

test('the browser may call chat from another origin', async () => {
  const t = convexTest(schema, modules)
  const response = await t.fetch('/api/chat', { method: 'OPTIONS', headers: { Origin: 'https://lab.example' } })
  expect(response.status).toBe(204)
  expect(response.headers.get('Access-Control-Allow-Origin')).toBe('https://lab.example')
  expect(response.headers.get('Access-Control-Allow-Headers')).toContain('Authorization')
})

test('chat refuses a signed-out caller', async () => {
  const t = convexTest(schema, modules)
  const response = await t.fetch('/api/chat', { method: 'POST', body: question })
  expect(response.status).toBe(401)
  expect(await response.json()).toEqual({ error: 'Sign in to ask Mambo.' })
})

test('a missing Together key is reported clearly', async () => {
  vi.stubEnv('TOGETHER_API_KEY', '')
  const ada = await asUser(convexTest(schema, modules))
  const response = await ada.fetch('/api/chat', { method: 'POST', body: question })
  expect(response.status).toBe(503)
  expect((await response.json()).error).toMatch(/Together AI key in Settings/)
})

test('chat streams the answer to a signed-in user', async () => {
  vi.stubEnv('TOGETHER_API_KEY', 'test-key')
  vi.stubGlobal('fetch', vi.fn(async () => sse('The femur ', 'is the thigh bone.')))
  const ada = await asUser(convexTest(schema, modules))
  const response = await ada.fetch('/api/chat', { method: 'POST', body: question })
  expect(response.status).toBe(200)
  expect(await response.text()).toBe('The femur is the thigh bone.')
})

test('explain needs a structure name', async () => {
  vi.stubEnv('TOGETHER_API_KEY', 'test-key')
  const ada = await asUser(convexTest(schema, modules))
  const response = await ada.fetch('/api/explain', { method: 'POST', body: JSON.stringify({ name: '' }) })
  expect(response.status).toBe(400)
  expect((await response.json()).error).toMatch(/structure name/)
})

const USER_KEY = 'tgp_v1_user_supplied_key_123456'

test('the browser may send its own Together key', async () => {
  const t = convexTest(schema, modules)
  const response = await t.fetch('/api/chat', { method: 'OPTIONS', headers: { Origin: 'https://lab.example' } })
  expect(response.headers.get('Access-Control-Allow-Headers')).toContain('X-Together-Key')
})

test("the user's Together key replaces the server key and is never sent back", async () => {
  vi.stubEnv('TOGETHER_API_KEY', '')
  const fetchMock = vi.fn(async () => sse('Thigh bone.'))
  vi.stubGlobal('fetch', fetchMock)
  const ada = await asUser(convexTest(schema, modules))
  const response = await ada.fetch('/api/chat', { method: 'POST', body: question, headers: { 'X-Together-Key': USER_KEY } })
  expect(response.status).toBe(200)
  const text = await response.text()
  expect(text).toBe('Thigh bone.')
  expect(text).not.toContain(USER_KEY)
  const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
  expect((init.headers as Record<string, string>).Authorization).toBe(`Bearer ${USER_KEY}`)
})

test('a rejected user key gets a clear message', async () => {
  vi.stubEnv('TOGETHER_API_KEY', 'server-key')
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ error: { message: 'Invalid API key' } }, { status: 401 })))
  const ada = await asUser(convexTest(schema, modules))
  const response = await ada.fetch('/api/explain', {
    method: 'POST',
    body: JSON.stringify({ name: 'Femur', note: 'Thigh bone.' }),
    headers: { 'X-Together-Key': USER_KEY },
  })
  expect(response.status).toBe(401)
  expect((await response.json()).error).toMatch(/rejected your API key/)
})

test('a malformed key header falls back to the server key', async () => {
  vi.stubEnv('TOGETHER_API_KEY', 'server-key')
  const fetchMock = vi.fn(async () => sse('ok'))
  vi.stubGlobal('fetch', fetchMock)
  const ada = await asUser(convexTest(schema, modules))
  await (await ada.fetch('/api/chat', { method: 'POST', body: question, headers: { 'X-Together-Key': 'short' } })).text()
  const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
  expect((init.headers as Record<string, string>).Authorization).toBe('Bearer server-key')
})
