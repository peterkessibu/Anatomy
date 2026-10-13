import type { Structure } from '../catalog.ts'
import { useExplain } from '../lib/useExplain.ts'
import { useUserProfile } from '../lib/userProfileContext.ts'

type StudyPanelProps = {
  structure: Structure
  byId: Record<string, Structure>
  notes: string
  onNotes: (value: string) => void
  onSelect: (id: string) => void
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function StudyPanel({ structure, byId, notes, onNotes, onSelect, open, onOpenChange }: StudyPanelProps) {
  const explain = useExplain()
  const { profile } = useUserProfile()

  if (!open) {
    return (
      <button type="button" className="details-toggle" onClick={() => onOpenChange(true)} aria-expanded={false}>
        <span className="eyebrow">Details</span>
        <span>{structure.name}</span>
      </button>
    )
  }

  return (
    <aside className="panel detail-panel">
      <div className="detail-head">
        <p className="eyebrow">
          {structure.region} · {structure.system}
        </p>
        <button type="button" className="details-close" onClick={() => onOpenChange(false)} aria-label="Hide details">
          ×
        </button>
      </div>
      <h2>{structure.name}</h2>
      <p className="catalog-note">{structure.note}</p>
      <div className="neighbors">
        {structure.neighbors.map((id) => (
          <button key={id} type="button" onClick={() => onSelect(id)}>
            {byId[id]?.name ?? id}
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
      <button
        type="button"
        className="explain"
        onClick={() => void explain.run({ name: structure.name, note: structure.note, notes, role: profile?.role })}
        disabled={explain.phase === 'loading'}
      >
        {explain.phase === 'loading' ? 'Asking Gemini…' : 'Explain'}
      </button>
      {explain.error ? <p className="banner error">{explain.error}</p> : null}
      {explain.text ? <article className="explanation">{explain.text}</article> : null}
      {explain.phase === 'idle' ? (
        <p className="fine-print">Explain runs only when you click. It sends the catalog name, catalog note, your notes, and your role.</p>
      ) : null}
    </aside>
  )
}
