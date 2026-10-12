import { useState } from 'react'
import { GESTURE_ROWS, type GestureSettings } from '../lib/gestureSettings.ts'
import type { GestureId } from '../lib/gestures.ts'

type GestureHudProps = {
  live: boolean
  chip: string | null
  settings: GestureSettings
  onSettings: (settings: GestureSettings) => void
}

export function GestureHud({ live, chip, settings, onSettings }: GestureHudProps) {
  const [open, setOpen] = useState(false)
  const text = live
    ? 'Open palm orbits · Pinch selects · Spread explodes · Pinch-drag zooms · Fist resets · Point-flick peels layers'
    : 'Camera unavailable. Drag to orbit, scroll to zoom, click a structure to select.'

  const toggle = (id: GestureId) => {
    onSettings({ ...settings, enabled: { ...settings.enabled, [id]: !settings.enabled[id] } })
  }

  return (
    <>
      <div className={live ? 'gesture-legend' : 'gesture-legend fallback'}>
        <span>{text}</span>
        <button
          type="button"
          className="legend-help"
          aria-expanded={open}
          aria-label="Gesture list"
          onClick={() => setOpen((value) => !value)}
        >
          ?
        </button>
      </div>
      {chip ? (
        <p className="gesture-chip" role="status">
          {chip}
        </p>
      ) : null}
      {open ? (
        <div className="gesture-panel" role="dialog" aria-label="Gestures">
          <label className="gesture-sensitivity">
            Sensitivity
            <input
              type="range"
              min={0.7}
              max={1.4}
              step={0.1}
              value={settings.sensitivity}
              aria-label="Gesture sensitivity"
              onChange={(event) => onSettings({ ...settings, sensitivity: Number(event.target.value) })}
            />
          </label>
          {GESTURE_ROWS.map((row) => (
            <label key={row.id}>
              <input type="checkbox" checked={settings.enabled[row.id]} onChange={() => toggle(row.id)} />
              <span>{row.name}</span>
              <small>{row.result}</small>
            </label>
          ))}
        </div>
      ) : null}
    </>
  )
}
