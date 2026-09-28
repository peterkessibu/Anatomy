import { useEffect, useRef, useState } from 'react'
import { catalogById, type Structure } from '../catalog.ts'
import { streamExplanation } from '../lib/explain.ts'

type StudyPanelProps = {
  structure: Structure
  notes: string
  onNotes: (value: string) => void
  onSelect: (id: string) => void
}

type ExplainPhase = 'idle' | 'loading' | 'done' | 'error'

export function StudyPanel({ structure, notes, onNotes, onSelect }: StudyPanelProps) {
  const [phase, setPhase] = useState<ExplainPhase>('idle')
  const [explanation, setExplanation] = useState('')
  const [error, setError] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => () => abortRef.current?.abort(), [])

  async function explain() {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setPhase('loading')
    setError(null)
    setExplanation('')
    try {
      await streamExplanation(
        { name: structure.name, note: structure.note, notes },
        (text) => {
          setExplanation(text)
          setPhase('loading')
        },
        controller.signal,
      )
      setPhase('done')
    } catch (caught) {
      if (controller.signal.aborted) return
      setPhase('error')
      setError(caught instanceof Error ? caught.message : 'Could not reach Gemini.')
    }
  }

  return (
    <aside className="panel detail-panel">
      <p className="eyebrow">
        {structure.region} · {structure.system}
      </p>
      <h2>{structure.name}</h2>
      <p className="catalog-note">{structure.note}</p>
      <div className="neighbors">
        {structure.neighbors.map((id) => (
          <button key={id} type="button" onClick={() => onSelect(id)}>
            {catalogById[id]?.name ?? id}
          </button>
        ))}
      </div>
      <label className="notes">
        <span>Your notes</span>
        <textarea
          value={notes}
          onChange={(event) => onNotes(event.target.value)}
          placeholder="Saved in this browser only."
          rows={4}
        />
      </label>
      <button type="button" className="explain" onClick={() => void explain()} disabled={phase === 'loading'}>
        {phase === 'loading' ? 'Asking Gemini…' : 'Explain'}
      </button>
      {error ? <p className="banner error">{error}</p> : null}
      {explanation ? <article className="explanation">{explanation}</article> : null}
      {phase === 'idle' ? (
        <p className="fine-print">Explain runs only when you click. It sends the catalog name, catalog note, and your notes.</p>
      ) : null}
    </aside>
  )
}
