import { useState } from 'react'

const DEPTHS = ['Intact', 'Pericardium off', 'Opened'] as const

type Callout = { n: number; name: string; x: number; y: number; depths: number[] }

const CALLOUTS: Callout[] = [
  { n: 1, name: 'Aorta', x: 262, y: 56, depths: [0, 1, 2] },
  { n: 2, name: 'Pulmonary trunk', x: 134, y: 84, depths: [0, 1, 2] },
  { n: 3, name: 'Pericardium', x: 64, y: 232, depths: [0] },
  { n: 4, name: 'Right coronary artery', x: 112, y: 208, depths: [1] },
  { n: 5, name: 'Right ventricle', x: 146, y: 262, depths: [2] },
  { n: 6, name: 'Left ventricle', x: 244, y: 236, depths: [2] },
  { n: 7, name: 'Interventricular septum', x: 196, y: 300, depths: [2] },
]

const BODY =
  'M180 120C140 100 92 118 84 170C76 226 120 290 196 344C252 300 292 240 286 180C282 132 236 108 204 128Z'

export function HeartDemo() {
  const [depth, setDepth] = useState(0)

  return (
    <figure className="plate" data-depth={depth}>
      <div className="plate-figure">
        <svg viewBox="0 0 360 400" role="img" aria-labelledby="plate-title">
          <title id="plate-title">Schematic heart, anterior view, {DEPTHS[depth].toLowerCase()}</title>
          <defs>
            <clipPath id="plate-body">
              <path d={BODY} />
            </clipPath>
          </defs>

          <g className="plate-vessels">
            <path d="M232 120L236 34" />
            <path d="M206 128C204 90 214 60 246 56C278 52 296 72 294 104" />
            <path d="M176 132C168 100 150 84 124 82" />
          </g>

          <g className="plate-chambers" clipPath="url(#plate-body)">
            <rect className="plate-right" x="60" y="100" width="134" height="260" />
            <rect className="plate-left" x="194" y="100" width="120" height="260" />
            <path className="plate-line" d="M190 150C188 220 192 280 196 334" />
            <path className="plate-line" d="M96 196C150 206 230 206 284 182" />
          </g>

          <g className="plate-myo">
            <path d={BODY} />
            <path className="plate-coronary" d="M198 136C202 200 204 262 198 330" />
            <path className="plate-coronary" d="M182 148C140 168 110 200 104 236" />
          </g>

          <path className="plate-outline" d={BODY} />

          <path
            className="plate-peri"
            d="M178 96C126 74 62 104 58 170C52 240 112 312 198 372C268 322 316 252 310 176C304 116 246 84 206 104Z"
          />

          {CALLOUTS.map((c) =>
            c.depths.includes(depth) ? (
              <g key={c.n} className="plate-callout" transform={`translate(${c.x} ${c.y})`}>
                <circle r="10" />
                <text dy="0.35em">{c.n}</text>
              </g>
            ) : null,
          )}
        </svg>
      </div>

      <figcaption className="plate-caption">
        <p className="plate-label">Plate 1 · Heart, anterior view</p>
        <ol className="plate-legend">
          {CALLOUTS.map((c) => (
            <li key={c.n} data-visible={c.depths.includes(depth) || undefined}>
              <span>{c.n}</span>
              {c.name}
            </li>
          ))}
        </ol>
        <div className="plate-depth" role="group" aria-label="Dissection depth">
          {DEPTHS.map((label, index) => (
            <button
              key={label}
              type="button"
              aria-pressed={depth === index}
              onClick={() => setDepth(index)}
            >
              {label}
            </button>
          ))}
        </div>
      </figcaption>
    </figure>
  )
}
