import type { PackId } from '../lib/packs.ts'
import { packs } from '../lib/packs.ts'

type PackBarProps = {
  packId: PackId
  locked: boolean
  onChange: (id: PackId) => void
}

export function PackBar({ packId, locked, onChange }: PackBarProps) {
  return (
    <div className="pack-bar" role="tablist" aria-label="Lab pack">
      {packs.map((pack) => (
        <button
          key={pack.id}
          type="button"
          role="tab"
          aria-selected={pack.id === packId}
          disabled={locked && pack.id !== packId}
          onClick={() => onChange(pack.id)}
        >
          <strong>{pack.label}</strong>
          <small>{pack.blurb}</small>
        </button>
      ))}
    </div>
  )
}
