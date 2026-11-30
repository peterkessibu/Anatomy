import { useEffect, useRef, useState } from 'react'
import { setKeysDialogOpen, useByoKeys } from '../lib/byoKeys.ts'
import { formatRemaining, secondsLeft, useVoiceClock, voiceMeter } from '../lib/voiceMeter.ts'

/** Under this many seconds the timer warns. */
const LOW_SECONDS = 60

/**
 * Free voice time left, in the header so it is always in view. It counts down every
 * second while a session runs, warns at one minute, and opens Settings when clicked.
 * Hidden with the user's own Deepgram key (unlimited) and in local-only mode.
 */
export function VoiceTimer() {
  const keys = useByoKeys()
  const clock = useVoiceClock()
  const [now, setNow] = useState(() => Date.now())
  const [notice, setNotice] = useState('')
  const warned = useRef<'none' | 'low' | 'out'>('none')

  useEffect(() => {
    if (!clock.live) return
    const tick = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(tick)
  }, [clock.live])

  const left = secondsLeft(clock, clock.live ? now : undefined)

  // Announce the one-minute mark and the end once each, for screen readers too.
  useEffect(() => {
    if (left == null) return
    if (left <= 0 && warned.current !== 'out') {
      warned.current = 'out'
      setNotice('Free voice minutes used. Add your own Deepgram key in Settings for unlimited voice.')
    } else if (left > 0 && left <= LOW_SECONDS && warned.current === 'none') {
      warned.current = 'low'
      setNotice('One minute of free voice left.')
    }
  }, [left])

  if (keys.deepgram || !voiceMeter() || left == null) return null

  const level = left <= 0 ? 'out' : left <= LOW_SECONDS ? 'low' : 'ok'
  return (
    <>
      <button
        type="button"
        className="voice-timer"
        data-level={level}
        title={level === 'out' ? 'Add your own Deepgram key for unlimited voice' : 'Free voice time left. Add your own key for unlimited voice.'}
        onClick={() => setKeysDialogOpen(true)}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <rect x="6" y="1.5" width="4" height="8" rx="2" />
          <path d="M3.5 7.5a4.5 4.5 0 0 0 9 0M8 12v2.2" />
        </svg>
        {level === 'out' ? (
          <span>Voice used · Add key</span>
        ) : (
          <span>
            <strong>{formatRemaining(left)}</strong> voice left
          </span>
        )}
      </button>
      <span className="visually-hidden" role="status" aria-live="polite">
        {notice}
      </span>
    </>
  )
}
