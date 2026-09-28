import { useEffect, useState } from 'react'
import { catalogById } from '../catalog.ts'
import type { ClinicalCase } from '../data/cases.ts'
import { streamExplanation } from '../lib/explain.ts'

type CasePanelProps = {
  cases: ClinicalCase[]
  activeId: string | null
  onSelect: (id: string) => void
}

export function CasePanel({ cases, activeId, onSelect }: CasePanelProps) {
  const active = cases.find((item) => item.id === activeId) ?? null
  const primary = active ? catalogById[active.structureIds[0] ?? ''] : undefined
  const [phase, setPhase] = useState<'idle' | 'loading' | 'done' | 'error'>('idle')
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setPhase('idle')
    setText('')
    setError(null)
  }, [activeId])

  async function explain() {
    if (!primary) return
    setPhase('loading')
    setError(null)
    setText('')
    try {
      await streamExplanation(
        { name: primary.name, note: primary.note, notes: active?.vignette ?? '' },
        (next) => setText(next),
        new AbortController().signal,
      )
      setPhase('done')
    } catch (caught) {
      setPhase('error')
      setError(caught instanceof Error ? caught.message : 'Could not reach Gemini.')
    }
  }

  return (
    <aside className="panel detail-panel">
      <p className="eyebrow">Clinical cases</p>
      {!active ? (
        <>
          <h2>Pick a vignette</h2>
          <p className="catalog-note">Choosing a case highlights the structures it depends on.</p>
        </>
      ) : (
        <>
          <h2>{active.title}</h2>
          <p className="catalog-note">{active.vignette}</p>
          <div className="neighbors">
            {active.structureIds.map((id) => (
              <span key={id} className="chip">
                {catalogById[id]?.name ?? id}
              </span>
            ))}
          </div>
          <button type="button" className="explain" onClick={() => void explain()} disabled={!primary || phase === 'loading'}>
            {phase === 'loading' ? 'Asking Gemini…' : `Explain ${primary?.name ?? ''}`}
          </button>
          {error ? <p className="banner error">{error}</p> : null}
          {text ? <article className="explanation">{text}</article> : null}
        </>
      )}
      <ul className="case-list">
        {cases.map((item) => (
          <li key={item.id}>
            <button type="button" className={item.id === activeId ? 'is-selected' : ''} onClick={() => onSelect(item.id)}>
              {item.title}
            </button>
          </li>
        ))}
      </ul>
    </aside>
  )
}
