import { useMemo, useState } from 'react'
import { systemLabel, type Structure, type SystemName } from '../catalog.ts'

const order: SystemName[] = ['bone', 'muscle', 'organ', 'covering']

type StructureListProps = {
  structures: Structure[]
  selectedId: string
  onSelect: (id: string) => void
}

export function StructureList({ structures, selectedId, onSelect }: StructureListProps) {
  const [query, setQuery] = useState('')
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return structures.filter((structure) => {
      if (!needle) return true
      return (
        structure.name.toLowerCase().includes(needle) ||
        structure.region.toLowerCase().includes(needle) ||
        structure.system.includes(needle)
      )
    })
  }, [query, structures])

  return (
    <aside className="panel list-panel">
      <label className="search">
        <span>Structures</span>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search bones, muscles, organs"
          type="search"
        />
      </label>
      <div className="list-scroll">
        {order.map((system) => {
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
        {!filtered.length ? <p className="empty">No structures match that search.</p> : null}
      </div>
      <p className="fine-print">Schematic teaching model, not a clinical scan.</p>
    </aside>
  )
}
