import { useState } from 'react'

export function HeartDemo() {
  const [open, setOpen] = useState(false)
  return (
    <div className={open ? 'heart-demo is-open' : 'heart-demo'}>
      <svg className="heart-svg" viewBox="0 0 280 220" role="img" aria-label="Stylized heart in three layers">
        <g className="heart-layer heart-peri">
          <path d="M140 40c-28-28-78-8-78 36 0 48 78 104 78 104s78-56 78-104c0-44-50-64-78-36z" />
        </g>
        <g className="heart-layer heart-myo">
          <path d="M140 58c-22-22-60-6-60 28 0 36 60 78 60 78s60-42 60-78c0-34-38-50-60-28z" />
        </g>
        <g className="heart-layer heart-chambers">
          <path d="M140 86c-12 8-28 28-28 44 0 10 8 16 16 16 6 0 10-4 12-10 2 6 6 10 12 10 8 0 16-6 16-16 0-16-16-36-28-44z" />
          <path d="M112 118h16M152 118h16M128 108v28M152 108v28" />
        </g>
      </svg>
      <div className="heart-copy">
        <p className="mark">Try a peel</p>
        <h2>Hover to dissect</h2>
        <p>Three teaching layers spring apart: pericardium, muscle, then the chambers. On the bench, a spread does this to the whole model.</p>
        <button type="button" aria-pressed={open} onClick={() => setOpen((value) => !value)}>
          {open ? 'Restore the heart' : 'Dissect the heart'}
        </button>
      </div>
    </div>
  )
}
