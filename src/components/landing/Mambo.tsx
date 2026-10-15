import { useEffect, useId, useRef, useState } from 'react'
import { MAMBO_CLICK_LINES, nextMamboLine } from '../../lib/mamboReply.ts'

type MamboProps = {
  label?: string
  bubble?: string | null
  compact?: boolean
}

function prefersStillMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function Mambo({ label = 'Mambo, the anatomy guide', bubble, compact = false }: MamboProps) {
  const [pupil, setPupil] = useState({ x: 0, y: 0 })
  const [lineIndex, setLineIndex] = useState(-1)
  const [still, setStill] = useState(prefersStillMotion)
  const figure = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const clickLine = lineIndex >= 0 ? MAMBO_CLICK_LINES[lineIndex] : null
  const spoken = bubble === undefined ? clickLine : bubble

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setStill(query.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    if (still) return
    const onMove = (event: PointerEvent) => {
      const box = figure.current?.getBoundingClientRect()
      if (!box) return
      const dx = (event.clientX - (box.left + box.width / 2)) / (box.width / 2)
      const dy = (event.clientY - (box.top + box.height * 0.4)) / (box.height / 2)
      setPupil({
        x: Math.max(-1, Math.min(1, dx)) * 3.5,
        y: Math.max(-1, Math.min(1, dy)) * 2.5,
      })
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => window.removeEventListener('pointermove', onMove)
  }, [still])

  return (
    <div className={still ? 'mambo is-still' : 'mambo'} ref={figure} data-compact={compact || undefined}>
      <button
        type="button"
        className="mambo-hit"
        aria-describedby={spoken ? titleId : undefined}
        onClick={() => setLineIndex((index) => nextMamboLine(index).index)}
      >
        <span className="visually-hidden">{label}. Click for a tip.</span>
        <svg className="mambo-svg" viewBox="0 0 240 280" aria-hidden="true">
          <ellipse className="mambo-shadow" cx="120" cy="266" rx="58" ry="8" />
          <g className="mambo-bob">
            <path
              className="mambo-coat"
              d="M70 158c-2 8-16 28-14 62 2 22 18 40 64 44 46-4 62-22 64-44 2-34-12-54-14-62-16 18-34 26-50 26s-34-8-50-26z"
            />
            <path className="mambo-coat-fold" d="M120 168v92" />
            <path
              className="mambo-sleeve"
              d="M74 164c-22 6-34 28-30 48 4 10 14 8 18-2 6-16 14-32 28-38z"
            />
            <g className="mambo-arm">
              <path
                className="mambo-sleeve"
                d="M166 164c22 6 34 28 30 48-4 10-14 8-18-2-6-16-14-32-28-38z"
              />
              <circle className="mambo-hand" cx="198" cy="214" r="11" />
            </g>
            <circle className="mambo-hand" cx="46" cy="214" r="11" />
            <circle className="mambo-face" cx="120" cy="112" r="54" />
            <path className="mambo-cap" d="M72 104c8-40 88-44 104-6-14-22-36-32-52-32s-40 10-52 38z" />
            <path className="mambo-cap-band" d="M78 108c12 10 72 10 86-2" />
            <circle className="mambo-cheek" cx="86" cy="124" r="7" />
            <circle className="mambo-cheek" cx="154" cy="124" r="7" />
            <g className="mambo-eye">
              <ellipse cx="102" cy="114" rx="13" ry="15" />
              <circle className="mambo-pupil" cx="104" cy="116" r="5.5" style={{ transform: `translate(${pupil.x}px, ${pupil.y}px)` }} />
              <ellipse className="mambo-lid" cx="102" cy="114" rx="14" ry="16" />
            </g>
            <g className="mambo-eye">
              <ellipse cx="140" cy="114" rx="13" ry="15" />
              <circle className="mambo-pupil" cx="142" cy="116" r="5.5" style={{ transform: `translate(${pupil.x}px, ${pupil.y}px)` }} />
              <ellipse className="mambo-lid" cx="140" cy="114" rx="14" ry="16" />
            </g>
            <path className="mambo-smile" d="M106 136c6 10 24 10 30 0" />
            <path
              className="mambo-scope"
              d="M98 146c-2 16 8 28 20 26 8-1 14-8 16-16"
            />
            <circle className="mambo-scope-bell" cx="138" cy="156" r="7" />
            <path
              className="mambo-heart"
              d="M120 196c-10-8-18-2-18 7 0 8 8 14 18 22 10-8 18-14 18-22 0-9-8-15-18-7z"
            />
          </g>
        </svg>
      </button>
      {spoken ? (
        <p className="mambo-bubble" id={titleId} role="status">
          {spoken}
        </p>
      ) : (
        <p className="mambo-hint">Click Mambo</p>
      )}
    </div>
  )
}
