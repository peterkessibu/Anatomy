import { useMemo, useState } from 'react'
import { matchesSex, systemLabel, systemOrder, type BodySex, type Structure } from '../catalog.ts'
import { structureVisible, type Peel } from '../lib/layers.ts'

type StructureListProps = {
  structures: Structure[]
  selectedId: string
  peel: Peel
  onSelect: (id: string) => void
  bodySex?: BodySex
}

export function StructureList({ structures, selectedId, peel, onSelect, bodySex = 'male' }: StructureListProps) {
  const [query, setQuery] = useState('')
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return structures.filter((structure) => {
      if (!structureVisible(structure.system, peel)) return false
      if (!needle && !matchesSex(structure.sex, bodySex)) return false
      if (!needle) return true
      return (
        structure.name.toLowerCase().includes(needle) ||
        structure.region.toLowerCase().includes(needle) ||
        structure.system.includes(needle)
      )
    })
  }, [bodySex, peel, query, structures])

  return (
    <aside className="panel list-panel">
      <label className="search">
        <span>Structures</span>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search this pack"
          type="search"
        />
      </label>
      <div className="list-scroll">
        {systemOrder.map((system) => {
          const items = filtered.filter((structure) => structure.system === system)
          if (!items.length) return null
          return (
            <section key={system}>
              <h2>{systemLabel[system]}</h2>
              <ul>
                {items.map((structure) => (
                  <li key={structure.id}>
                    <button
                      type="button"
                      className={structure.id === selectedId ? 'is-selected' : ''}
                      onClick={() => onSelect(structure.id)}
                    >
                      <span className={`swatch swatch-${structure.system}`} />
                      <span>
                        <strong>{structure.name}</strong>
                        <small>{structure.region}</small>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
        {!filtered.length ? <p className="empty">No structures on this layer.</p> : null}
      </div>
      <p className="fine-print">
        Reference meshes where a pack has them. Schematic shapes fill in the rest. Not a clinical scan.
      </p>
    </aside>
  )
}
