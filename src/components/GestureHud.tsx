import { useState } from 'react'
import { GESTURE_ROWS, type GestureSettings } from '../lib/gestureSettings.ts'
import type { GestureId } from '../lib/gestures.ts'

const GROUPS = [
  { id: 'main', title: 'Main hand (your right)' },
  { id: 'support', title: 'Support hand (your left)' },
  { id: 'both', title: 'Both hands' },
] as const

type GestureHudProps = {
  live: boolean
  chip: string | null
  settings: GestureSettings
  onSettings: (settings: GestureSettings) => void
}

export function GestureHud({ live, chip, settings, onSettings }: GestureHudProps) {
  const [open, setOpen] = useState(false)
  const text = live
    ? 'Right hand moves: palm orbits · pinch selects · point-flick peels · fist resets. Left hand commands: peace labels · OK details · thumbs up focuses. Both hands: pinch zooms · turn rotates · pull apart explodes.'
    : 'Camera unavailable. Drag to orbit, scroll to zoom, click a structure to select.'

  const toggle = (id: GestureId) => {
    onSettings({ ...settings, enabled: { ...settings.enabled, [id]: !settings.enabled[id] } })
  }

  return (
    <>
      <button
        type="button"
        className={live ? 'gesture-button' : 'gesture-button fallback'}
        aria-expanded={open}
        aria-controls="gesture-panel"
        aria-label={live ? 'Hand tracking gestures' : 'Camera unavailable: mouse controls'}
        title={live ? 'Hand tracking gestures' : 'Camera unavailable'}
        onClick={() => setOpen((value) => !value)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12" />
          <path d="M11 11.5V4a1.5 1.5 0 0 1 3 0v7.5" />
          <path d="M14 11.5V5.5a1.5 1.5 0 0 1 3 0V14" />
          <path d="M17 9.5a1.5 1.5 0 0 1 3 0V15a7 7 0 0 1-7 7h-1.2a6 6 0 0 1-4.6-2.2L3.6 15.4a1.6 1.6 0 0 1 2.4-2.1L8 15.2" />
        </svg>
      </button>
      {chip ? (
        <p className="gesture-chip" role="status">
          {chip}
        </p>
      ) : null}
      {open ? (
        <div id="gesture-panel" className="gesture-panel" role="dialog" aria-label="Gestures">
          <div className="gesture-panel-head">
            <strong>{live ? 'Hand tracking' : 'Camera unavailable'}</strong>
            <button type="button" className="gesture-close" aria-label="Close gestures" onClick={() => setOpen(false)}>
              ×
            </button>
          </div>
          <p className={live ? 'gesture-summary' : 'gesture-summary fallback'}>{text}</p>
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
          {GROUPS.map((group) => (
            <fieldset key={group.id} className="gesture-group">
              <legend>{group.title}</legend>
              {GESTURE_ROWS.filter((row) => row.group === group.id).map((row) => (
                <label key={row.id}>
                  <input type="checkbox" checked={settings.enabled[row.id]} onChange={() => toggle(row.id)} />
                  <span>{row.name}</span>
                  <small>{row.result}</small>
                </label>
              ))}
            </fieldset>
          ))}
        </div>
      ) : null}
    </>
  )
}
