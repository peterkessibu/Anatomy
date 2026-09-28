import { peelLabel, type Peel } from '../lib/layers.ts'

type LayerHudProps = {
  peel: Peel
  layers: Peel[]
  onChange: (peel: Peel) => void
}

export function LayerHud({ peel, layers, onChange }: LayerHudProps) {
  return (
    <div className="layer-hud" role="radiogroup" aria-label="Dissection layer">
      <p>Layers</p>
      {layers.map((layer) => (
        <button key={layer} type="button" role="radio" aria-checked={layer === peel} onClick={() => onChange(layer)}>
          {peelLabel[layer]}
        </button>
      ))}
      <small>Point and flick down to peel. Flick up to restore.</small>
    </div>
  )
}
