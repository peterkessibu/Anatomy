import { useSyncExternalStore } from 'react'

/** Free voice time, counted by the server. Both calls resolve to the seconds left. */
export type VoiceMeter = {
  usage: () => Promise<number>
  beat: (final?: boolean) => Promise<number>
  /** Whether this account has claimed its free minutes on the welcome screen. */
  claimed: () => Promise<boolean>
  claim: () => Promise<number>
}

let meter: VoiceMeter | null = null

/** main.tsx sets this with Convex. Without Convex (local-only mode) voice is unmetered. */
export function setVoiceMeter(next: VoiceMeter | null) {
  meter = next
}

export function voiceMeter(): VoiceMeter | null {
  return meter
}

/** The free voice minutes are used up. The user can add their own Deepgram key. */
export class VoiceQuotaError extends Error {
  constructor(message = 'Your 5 free voice minutes are used. Add your Deepgram key to keep talking.') {
    super(message)
    this.name = 'VoiceQuotaError'
  }
}

/**
 * Free voice time left, shared so the header timer can show what the mic measures.
 * `at` is when `remaining` was last reported; while `live`, time keeps running down from it.
 */
export type VoiceClock = { remaining: number | null; at: number; live: boolean }

let clock: VoiceClock = { remaining: null, at: 0, live: false }
const clockListeners = new Set<() => void>()

export function setVoiceClock(next: Partial<VoiceClock>) {
  clock = { ...clock, ...next, at: next.remaining !== undefined ? Date.now() : clock.at }
  for (const listener of clockListeners) listener()
}

export function getVoiceClock(): VoiceClock {
  return clock
}

export function useVoiceClock(): VoiceClock {
  return useSyncExternalStore(
    (listener) => {
      clockListeners.add(listener)
      return () => {
        clockListeners.delete(listener)
      }
    },
    () => clock,
    () => clock,
  )
}

/** Seconds left right now: the last report, minus the time since while a session is live. */
export function secondsLeft(value: VoiceClock, now = Date.now()): number | null {
  if (value.remaining == null) return null
  return Math.max(0, value.live ? value.remaining - (now - value.at) / 1000 : value.remaining)
}

/** Seconds as m:ss. */
export function formatRemaining(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds))
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}
