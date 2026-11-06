import { createContext, createElement, useContext, useMemo, useState, type ReactNode } from 'react'
import { browserStorage, clearProfile, loadProfile, saveProfile, type UserProfile } from './userProfile.ts'

export type ProfileStatus = 'local' | 'loading' | 'signedOut' | 'signedIn'

export type PasswordSignIn = {
  email: string
  password: string
  flow: 'signIn' | 'signUp'
}

export type PasswordReset = {
  /** Emails a reset code. Resolves to an error message, or null when sent. */
  request: (email: string) => Promise<string | null>
  /** Checks the code and sets the new password, which also signs in. */
  confirm: (input: { email: string; code: string; newPassword: string }) => Promise<string | null>
}

export type UserProfileContextValue = {
  profile: UserProfile | null
  cachedProfile: UserProfile | null
  status: ProfileStatus
  accountEmail: string
  save: (profile: UserProfile) => boolean | Promise<boolean>
  clear: () => void | Promise<void>
  signInWithPassword: ((input: PasswordSignIn) => Promise<string | null>) | null
  passwordReset: PasswordReset | null
}

const UserProfileContext = createContext<UserProfileContextValue | null>(null)

type ProviderProps = {
  children: ReactNode
  storage?: Storage | null
}

export function UserProfileProvider({ children, storage }: ProviderProps) {
  const resolved = storage === undefined ? browserStorage() : storage
  const [profile, setProfile] = useState<UserProfile | null>(() => loadProfile(resolved))
  const value = useMemo<UserProfileContextValue>(
    () => ({
      profile,
      cachedProfile: profile,
      status: 'local',
      accountEmail: profile?.email ?? '',
      save(next) {
        const stored = saveProfile(next, resolved)
        setProfile(next)
        return stored
      },
      clear() {
        clearProfile(resolved)
        setProfile(null)
      },
      signInWithPassword: null,
      passwordReset: null,
    }),
    [profile, resolved],
  )
  return createElement(UserProfileContext.Provider, { value }, children)
}

export function UserProfileState({ value, children }: { value: UserProfileContextValue; children: ReactNode }) {
  return createElement(UserProfileContext.Provider, { value }, children)
}

export function useUserProfile(): UserProfileContextValue {
  const value = useContext(UserProfileContext)
  if (!value) throw new Error('useUserProfile must be used within UserProfileProvider')
  return value
}
