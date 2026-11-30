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

/** Seconds as m:ss. */
export function formatRemaining(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds))
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}
