/// <reference types="vite/client" />
import { convexTest } from 'convex-test'
import { afterEach, expect, test, vi } from 'vitest'
import { api } from './_generated/api'
import schema from './schema'

const modules = import.meta.glob('./**/*.ts')

async function asUser(t: ReturnType<typeof convexTest>) {
  const userId = await t.run(async (ctx) => ctx.db.insert('users', { email: 'ada@school.edu' }))
  return t.withIdentity({ subject: `${userId}|session` })
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

test('a voice token needs a signed-in user', async () => {
  const t = convexTest(schema, modules)
  await expect(t.action(api.voice.createToken, {})).rejects.toThrow(/Sign in/)
})

test('a missing Deepgram key is reported clearly', async () => {
  vi.stubEnv('DEEPGRAM_API_KEY', '')
  const t = convexTest(schema, modules)
  const ada = await asUser(t)
  await expect(ada.action(api.voice.createToken, {})).rejects.toThrow(/DEEPGRAM_API_KEY/)
})

test('a signed-in user gets the short-lived Deepgram token', async () => {
  vi.stubEnv('DEEPGRAM_API_KEY', 'test-key')
  const fetchMock = vi.fn(async () => Response.json({ access_token: 'temp-token', expires_in: 30 }))
  vi.stubGlobal('fetch', fetchMock)
  const t = convexTest(schema, modules)
  const ada = await asUser(t)
  expect(await ada.action(api.voice.createToken, {})).toEqual({ token: 'temp-token', expiresIn: 30 })
  const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
  expect((init.headers as Record<string, string>).Authorization).toBe('Token test-key')
})
