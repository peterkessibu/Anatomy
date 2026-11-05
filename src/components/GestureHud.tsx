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
