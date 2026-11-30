import { useAuthActions, useConvexAuth } from '@convex-dev/auth/react'
import { useMutation, useQuery } from 'convex/react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { api } from '../../convex/_generated/api'
import {
  browserStorage,
  clearProfile,
  loadProfile,
  profileArgs,
  profileFromRemote,
  saveProfile,
  type UserProfile,
} from './userProfile.ts'
import { UserProfileState, type PasswordSignIn, type ProfileStatus, type UserProfileContextValue } from './userProfileContext.ts'

type Migration = 'idle' | 'pending' | 'done' | 'failed' | 'skipped'

function signInMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : ''
  const data =
    typeof error === 'object' && error && 'data' in error ? String((error as { data: unknown }).data) : ''
  const text = `${raw} ${data}`
  if (text.includes('Invalid password')) return 'Use at least 8 characters.'
  if (text.includes('Invalid credentials')) return 'That email and password do not match.'
  if (/already exists/i.test(text)) return 'An account with that email already exists. Sign in instead.'
  return 'Could not sign in with that email and password.'
}

type ProviderProps = {
  children: ReactNode
  storage?: Storage | null
}

export function ConvexUserProfileProvider({ children, storage }: ProviderProps) {
  const resolved = storage === undefined ? browserStorage() : storage
  const { isLoading, isAuthenticated } = useConvexAuth()
  const remote = useQuery(api.profiles.getMyProfile, isAuthenticated ? {} : 'skip')
  const upsert = useMutation(api.profiles.upsertProfile)
  const { signIn, signOut } = useAuthActions()
  const [cache, setCache] = useState<UserProfile | null>(() => loadProfile(resolved))
  const [optimistic, setOptimistic] = useState<UserProfile | null>(null)
  const [migration, setMigration] = useState<Migration>('idle')

  const remoteProfile = useMemo(() => (remote ? profileFromRemote(remote) : null), [remote])

  useEffect(() => {
    if (!isAuthenticated) {
      setMigration('idle')
      setOptimistic(null)
    }
  }, [isAuthenticated])

  useEffect(() => {
    if (!remoteProfile) return
    saveProfile(remoteProfile, resolved)
    setCache(remoteProfile)
    setOptimistic(null)
    setMigration('done')
  }, [remoteProfile, resolved])

  useEffect(() => {
    if (!isAuthenticated || remote == null || remote.profile !== null || migration !== 'idle') return
    const local = loadProfile(resolved)
    if (!local) {
      setMigration('skipped')
      return
    }
    setMigration('pending')
    void upsert(profileArgs(local))
      .then(() => setMigration('done'))
      .catch(() => setMigration('failed'))
  }, [isAuthenticated, remote, migration, resolved, upsert])

  const profile = useMemo(() => {
    if (!isAuthenticated) return null
    if (remoteProfile) return remoteProfile
    if (optimistic) return optimistic
    if (remote == null) return remote === undefined ? cache : null
    if (remote.profile === null && cache && (migration === 'idle' || migration === 'pending')) return cache
    return null
  }, [isAuthenticated, remoteProfile, optimistic, remote, cache, migration])

  const status: ProfileStatus = isLoading
    ? 'loading'
    : !isAuthenticated
      ? 'signedOut'
      : remote === undefined && !profile
        ? 'loading'
        : 'signedIn'

  const accountEmail = remote?.email || profile?.email || ''

  const value = useMemo<UserProfileContextValue>(
    () => ({
      profile,
      cachedProfile: cache,
      status,
      accountEmail,
      async save(next) {
        const withEmail = { ...next, email: accountEmail || next.email }
        try {
          await upsert(profileArgs(withEmail))
          const stored = saveProfile(withEmail, resolved)
          setCache(withEmail)
          setOptimistic(withEmail)
          return stored
        } catch {
          return false
        }
      },
      async clear() {
        clearProfile(resolved)
        setCache(null)
        setOptimistic(null)
        setMigration('idle')
        await signOut()
      },
      async signInWithPassword(input: PasswordSignIn) {
        try {
          const result = await signIn('password', {
            email: input.email.trim(),
            password: input.password,
            flow: input.flow,
          })
          if (!result.signingIn) return 'Check the email and password, then try again.'
          return null
        } catch (error) {
          return signInMessage(error)
        }
      },
    }),
    [profile, cache, status, accountEmail, upsert, resolved, signOut, signIn],
  )

  return <UserProfileState value={value}>{children}</UserProfileState>
}
