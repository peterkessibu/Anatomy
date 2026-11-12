import { loadHandTracker } from './handTracker.ts'

let started = false

/**
 * Warms the lab while the landing page or sign-in form is on screen: the lab
 * chunk (which also queues the anatomy models) and the hand-tracking model.
 * It waits for the first idle moment so the landing page paints first.
 */
export function preloadLab() {
  if (started || typeof window === 'undefined') return
  started = true
  const run = () => {
    // Same specifier as the lazy import in Shell.tsx, so both share one chunk.
    void import('../App.tsx').catch((error: unknown) => console.warn('Lab preload failed', error))
    loadHandTracker().catch((error: unknown) => {
      // The lab retries when the camera turns on and reports a failure there.
      console.warn('Hand tracking preload failed', error)
    })
  }
  if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 1500 })
  else setTimeout(run, 300)
}
