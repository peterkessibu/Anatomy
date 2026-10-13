/// <reference types="vite/client" />
import { convexTest } from 'convex-test'
import { expect, test } from 'vitest'
import { api } from './_generated/api'
import schema from './schema'

const modules = import.meta.glob('./**/*.ts')

const sample = {
  fullName: 'Ada Lovelace',
  role: 'medical student' as const,
  institution: 'St. Elsewhere',
  goal: 'exam prep' as const,
}

async function asUser(t: ReturnType<typeof convexTest>, email: string) {
  const userId = await t.run(async (ctx) => ctx.db.insert('users', { email }))
  return t.withIdentity({ subject: `${userId}|session` })
}

test('getMyProfile is null until sign-in', async () => {
  const t = convexTest(schema, modules)
  expect(await t.query(api.profiles.getMyProfile, {})).toBeNull()
})

test('upsertProfile requires sign-in', async () => {
  const t = convexTest(schema, modules)
  await expect(t.mutation(api.profiles.upsertProfile, sample)).rejects.toThrow(/Sign in required/)
})

test('a profile is private to its user and updates in place', async () => {
  const t = convexTest(schema, modules)
  const ada = await asUser(t, 'ada@school.edu')
  const grace = await asUser(t, 'grace@school.edu')
  const created = await ada.mutation(api.profiles.upsertProfile, sample)
  expect(created.email).toBe('ada@school.edu')
  expect(created.yearOrSpecialty).toBeNull()
  const seen = await ada.query(api.profiles.getMyProfile, {})
  expect(seen?.profile?.fullName).toBe('Ada Lovelace')
  const hidden = await grace.query(api.profiles.getMyProfile, {})
  expect(hidden?.email).toBe('grace@school.edu')
  expect(hidden?.profile).toBeNull()
  const updated = await ada.mutation(api.profiles.upsertProfile, {
    ...sample,
    fullName: 'Ada King',
    yearOrSpecialty: 'Year 2',
  })
  expect(updated.fullName).toBe('Ada King')
  expect(updated.yearOrSpecialty).toBe('Year 2')
  expect(updated.createdAt).toBe(created.createdAt)
  const rows = await t.run(async (ctx) => ctx.db.query('profiles').take(5))
  expect(rows).toHaveLength(1)
  const cleared = await ada.mutation(api.profiles.upsertProfile, { ...sample, fullName: 'Ada King' })
  expect(cleared.yearOrSpecialty).toBeNull()
})

test('blank names are rejected', async () => {
  const t = convexTest(schema, modules)
  const ada = await asUser(t, 'ada@school.edu')
  await expect(ada.mutation(api.profiles.upsertProfile, { ...sample, fullName: '  ' })).rejects.toThrow(/name/i)
})
