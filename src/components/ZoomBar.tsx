import { useEffect, useState, type RefObject } from 'react'

export type ZoomLink = {
  /** CameraRig calls this with the current camera distance. */
  report: ((distance: number) => void) | null
  /** ZoomBar calls this to move the camera to a distance. */
  set: ((distance: number) => void) | null
}

type ZoomBarProps = {
  link: RefObject<ZoomLink>
  /** Distance that counts as 100%: the pack's starting camera distance. */
  homeDistance: number
  minDistance: number
  maxDistance: number
}

const STEP = 1.25

/** Zoom percentage relative to the starting view, with a log-scale slider so 100% sits mid-track. */
export function ZoomBar({ link, homeDistance, minDistance, maxDistance }: ZoomBarProps) {
  const [distance, setDistance] = useState(homeDistance)

  useEffect(() => {
    const current = link.current
    current.report = (next) => setDistance((previous) => (Math.abs(previous - next) / previous < 0.004 ? previous : next))
    return () => {
      current.report = null
    }
  }, [link])

  const clamp = (value: number) => Math.min(maxDistance, Math.max(minDistance, value))
  const moveTo = (next: number) => {
    const clamped = clamp(next)
    link.current.set?.(clamped)
    setDistance(clamped)
  }

  const percent = Math.round((homeDistance / distance) * 100)
  const minPercent = Math.round((homeDistance / maxDistance) * 100)
  const maxPercent = Math.round((homeDistance / minDistance) * 100)
  // Slider runs on ln(zoom) so each notch is the same multiplicative step.
  const sliderMin = Math.log(homeDistance / maxDistance)
  const sliderMax = Math.log(homeDistance / minDistance)
  const sliderValue = Math.log(homeDistance / distance)

  return (
    <div className="zoom-bar" role="group" aria-label="Zoom">
      <button type="button" aria-label="Zoom out" disabled={distance >= maxDistance - 1e-3} onClick={() => moveTo(distance * STEP)}>
        −
      </button>
      <input
        type="range"
        min={sliderMin}
        max={sliderMax}
        step={0.01}
        value={sliderValue}
        aria-label="Zoom level"
        aria-valuetext={`${percent}%`}
        onChange={(event) => moveTo(homeDistance / Math.exp(Number(event.target.value)))}
      />
      <button type="button" aria-label="Zoom in" disabled={distance <= minDistance + 1e-3} onClick={() => moveTo(distance / STEP)}>
        +
      </button>
      <button
        type="button"
        className="zoom-value"
        title={`Reset to 100% (range ${minPercent}–${maxPercent}%)`}
        onClick={() => moveTo(homeDistance)}
      >
        {percent}%
      </button>
    </div>
  )
}
