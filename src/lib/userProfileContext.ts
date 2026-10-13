import { createContext, createElement, useContext, useMemo, useState, type ReactNode } from 'react'
import { browserStorage, clearProfile, loadProfile, saveProfile, type UserProfile } from './userProfile.ts'

export type UserProfileContextValue = {
  profile: UserProfile | null
  save: (profile: UserProfile) => boolean
  clear: () => void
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
      save(next) {
        const stored = saveProfile(next, resolved)
        setProfile(next)
        return stored
      },
      clear() {
        clearProfile(resolved)
        setProfile(null)
      },
    }),
    [profile, resolved],
  )
  return createElement(UserProfileContext.Provider, { value }, children)
}

export function useUserProfile(): UserProfileContextValue {
  const value = useContext(UserProfileContext)
  if (!value) throw new Error('useUserProfile must be used within UserProfileProvider')
  return value
}
