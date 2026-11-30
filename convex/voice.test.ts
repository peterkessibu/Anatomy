/// <reference types="vite/client" />
import { convexTest } from 'convex-test'
import { ConvexError } from 'convex/values'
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

async function seed(t: ReturnType<typeof convexTest>, secondsUsed: number) {
  const userId = await t.run(async (ctx) => ctx.db.insert('users', { email: 'grace@school.edu' }))
  await t.run(async (ctx) => ctx.db.insert('voiceUsage', { userId, secondsUsed }))
  return t.withIdentity({ subject: `${userId}|session` })
}

test('usage needs a signed-in user', async () => {
  const t = convexTest(schema, modules)
  await expect(t.query(api.voice.getVoiceUsage, {})).rejects.toThrow(/Sign in/)
  await expect(t.mutation(api.voice.recordVoiceUsage, {})).rejects.toThrow(/Sign in/)
})

test('a new account starts with five free minutes', async () => {
  const ada = await asUser(convexTest(schema, modules))
  expect(await ada.query(api.voice.getVoiceUsage, {})).toEqual({
    usedSeconds: 0,
    limitSeconds: 300,
    remainingSeconds: 300,
    claimed: false,
  })
})

test('claiming the free minutes marks the account once and keeps used time', async () => {
  const t = convexTest(schema, modules)
  await expect(t.mutation(api.voice.claimFreeVoice, {})).rejects.toThrow(/Sign in/)
  const ada = await asUser(t)
  expect(await ada.mutation(api.voice.claimFreeVoice, {})).toBe(300)
  expect((await ada.query(api.voice.getVoiceUsage, {})).claimed).toBe(true)
  // Claiming again never resets the clock.
  const grace = await seed(t, 120)
  expect(await grace.mutation(api.voice.claimFreeVoice, {})).toBe(180)
  expect(await grace.mutation(api.voice.claimFreeVoice, {})).toBe(180)
})

test('beats count server time, at most 20 seconds each, and a final beat stops the clock', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  try {
    vi.stubEnv('DEEPGRAM_API_KEY', 'test-key')
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ access_token: 'temp-token', expires_in: 30 })))
    vi.setSystemTime(new Date('2026-11-30T10:00:00Z'))
    const ada = await asUser(convexTest(schema, modules))
    await ada.action(api.voice.createToken, {})

    vi.setSystemTime(new Date('2026-11-30T10:00:15Z'))
    expect(await ada.mutation(api.voice.recordVoiceUsage, {})).toBe(285)

    // A stalled client that beats again after a minute only gets the 20 s cap.
    vi.setSystemTime(new Date('2026-11-30T10:01:15Z'))
    expect(await ada.mutation(api.voice.recordVoiceUsage, { final: true })).toBe(265)

    // After the final beat no time accrues until a new session opens.
    vi.setSystemTime(new Date('2026-11-30T10:05:00Z'))
    expect(await ada.mutation(api.voice.recordVoiceUsage, {})).toBe(265)
  } finally {
    vi.useRealTimers()
  }
})

test('no token once the free minutes are used, and Deepgram is not called', async () => {
  vi.stubEnv('DEEPGRAM_API_KEY', 'test-key')
  const fetchMock = vi.fn(async () => Response.json({ access_token: 'temp-token' }))
  vi.stubGlobal('fetch', fetchMock)
  const grace = await seed(convexTest(schema, modules), 300)
  const failure = await grace.action(api.voice.createToken, {}).catch((error: unknown) => error)
  expect(failure).toBeInstanceOf(ConvexError)
  expect((failure as ConvexError<{ code: string }>).data.code).toBe('VOICE_QUOTA_EXHAUSTED')
  expect(fetchMock).not.toHaveBeenCalled()
  expect((await grace.query(api.voice.getVoiceUsage, {})).remainingSeconds).toBe(0)
})
