import { GESTURE_IDS, type GestureCalibration, type GestureId } from './gestures.ts'

export type GestureSettings = {
  sensitivity: number
  enabled: Record<GestureId, boolean>
}

export type GestureRow = { id: GestureId; name: string; result: string; group: 'main' | 'support' | 'both' }

/** Main hand: the hand on your right side. Support hand: the other one. */
export const GESTURE_ROWS: GestureRow[] = [
  { id: 'orbit', name: 'Open palm', result: 'Orbit', group: 'main' },
  { id: 'pinch', name: 'Pinch', result: 'Select', group: 'main' },
  { id: 'pinch-zoom', name: 'Pinch-drag', result: 'Zoom', group: 'main' },
  { id: 'pinch-hold', name: 'Pinch and hold', result: 'Isolate', group: 'main' },
  { id: 'spread', name: 'Spread', result: 'Explode', group: 'main' },
  { id: 'fist', name: 'Fist', result: 'Reset', group: 'main' },
  { id: 'point', name: 'Point up or down', result: 'Peel layers', group: 'main' },
  { id: 'swipe', name: 'Point sideways', result: 'Next or previous part', group: 'main' },
  { id: 'circle', name: 'Circle one finger', result: 'Spin the model', group: 'main' },
  { id: 'palm-push', name: 'Palm push', result: 'Camera back', group: 'main' },
  { id: 'peace', name: 'Peace', result: 'Labels', group: 'support' },
  { id: 'three', name: 'Three fingers', result: 'Next pack', group: 'support' },
  { id: 'ok', name: 'OK sign', result: 'Details', group: 'support' },
  { id: 'thumb-up', name: 'Thumbs up', result: 'Focus on part', group: 'support' },
  { id: 'thumb-down', name: 'Thumbs down', result: 'Isolate', group: 'support' },
  { id: 'listen', name: 'Thumb and pinky', result: 'Talk on or off', group: 'support' },
  { id: 'two-zoom', name: 'Pinch with both', result: 'Zoom', group: 'both' },
  { id: 'two-twist', name: 'Both open, turn', result: 'Rotate', group: 'both' },
  { id: 'two-explode', name: 'Both open, pull apart', result: 'Explode', group: 'both' },
]

const SETTINGS_KEY = 'anatomy-gesture-settings'
const CALIBRATION_KEY = 'anatomy-gesture-calibration'

function defaultEnabled(): Record<GestureId, boolean> {
  return Object.fromEntries(GESTURE_IDS.map((id) => [id, true])) as Record<GestureId, boolean>
}

export function defaultGestureSettings(): GestureSettings {
  return { sensitivity: 1, enabled: defaultEnabled() }
}

export function loadGestureSettings(): GestureSettings {
  const fallback = defaultGestureSettings()
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw) as { sensitivity?: unknown; enabled?: Partial<Record<GestureId, boolean>> }
    const sensitivity = typeof parsed.sensitivity === 'number' ? parsed.sensitivity : 1
    const enabled = defaultEnabled()
    for (const id of GESTURE_IDS) {
      if (typeof parsed.enabled?.[id] === 'boolean') enabled[id] = parsed.enabled[id]
    }
    return { sensitivity: Math.max(0.7, Math.min(1.4, sensitivity)), enabled }
  } catch {
    return fallback
  }
}

export function saveGestureSettings(settings: GestureSettings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
}

export function loadGestureCalibration(): GestureCalibration | null {
  try {
    const raw = localStorage.getItem(CALIBRATION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<GestureCalibration>
    if (typeof parsed.pinch !== 'number' || typeof parsed.spread !== 'number' || typeof parsed.palm !== 'number') return null
    return { pinch: parsed.pinch, spread: parsed.spread, palm: parsed.palm }
  } catch {
    return null
  }
}

export function saveGestureCalibration(calibration: GestureCalibration) {
  localStorage.setItem(CALIBRATION_KEY, JSON.stringify(calibration))
}
