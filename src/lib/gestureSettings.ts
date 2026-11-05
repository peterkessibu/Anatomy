import { GESTURE_IDS, type GestureCalibration, type GestureId } from './gestures.ts'

export type GestureSettings = {
  sensitivity: number
  enabled: Record<GestureId, boolean>
}

export const GESTURE_ROWS: { id: GestureId; name: string; result: string }[] = [
  { id: 'orbit', name: 'Open palm', result: 'Orbit' },
  { id: 'pinch', name: 'Pinch', result: 'Select' },
  { id: 'pinch-zoom', name: 'Pinch-drag', result: 'Zoom' },
  { id: 'spread', name: 'Spread', result: 'Explode' },
  { id: 'fist', name: 'Fist', result: 'Reset' },
  { id: 'point', name: 'Point up or down', result: 'Peel layers' },
  { id: 'swipe', name: 'Point sideways', result: 'Next or previous part' },
  { id: 'two-zoom', name: 'Two-hand pinch', result: 'Zoom' },
  { id: 'two-twist', name: 'Two open hands', result: 'Twist' },
  { id: 'thumb-up', name: 'Thumbs up', result: 'Next quiz question' },
  { id: 'thumb-down', name: 'Thumbs down', result: 'Skip quiz question' },
  { id: 'peace', name: 'Peace', result: 'Labels' },
  { id: 'three', name: 'Three fingers', result: 'Next pack' },
  { id: 'ok', name: 'OK sign', result: 'Details' },
  { id: 'pinch-hold', name: 'Pinch and hold', result: 'Isolate' },
  { id: 'palm-push', name: 'Palm push', result: 'Camera back' },
  { id: 'listen', name: 'Thumb and pinky', result: 'Talk on or off' },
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
