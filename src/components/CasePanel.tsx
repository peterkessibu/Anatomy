import type { Structure } from '../catalog.ts'
import type { LabCase } from '../lib/cases.ts'
import { packById } from '../lib/packs.ts'
import { useExplain } from '../lib/useExplain.ts'
import { useUserProfile } from '../lib/userProfileContext.ts'

type CaseListProps = {
  cases: LabCase[]
  activeId: string | null
  onSelect: (id: string) => void
}

export function CaseList({ cases, activeId, onSelect }: CaseListProps) {
  return (
    <aside className="panel list-panel">
      <h2>Clinical cases</h2>
      <p className="catalog-note list-copy">Vignettes highlight a structure and its neighbors. Explain asks the tutor about the anatomy, not a diagnosis.</p>
      <ul className="schedule-list">
        {cases.map((item) => (
          <li key={item.id}>
            <button type="button" className={item.id === activeId ? 'is-selected' : ''} onClick={() => onSelect(item.id)}>
              <strong>{item.title}</strong>
              <small>{packById[item.pack].label}</small>
            </button>
          </li>
        ))}
      </ul>
    </aside>
  )
}

type CasePanelProps = {
  item: LabCase
  focus: Structure
  related: Structure[]
}

export function CasePanel({ item, focus, related }: CasePanelProps) {
  const explain = useExplain()
  const { profile } = useUserProfile()

  return (
    <aside className="panel detail-panel">
      <p className="eyebrow">Case · {item.pack}</p>
      <h2>{item.title}</h2>
      <p className="catalog-note">{item.vignette}</p>
      <p className="teaching">{item.teaching}</p>
      <div className="neighbors">
        <span className="chip">{focus.name}</span>
        {related.map((structure) => (
          <span key={structure.id} className="chip">
            {structure.name}
          </span>
        ))}
      </div>
      <button
        type="button"
        className="explain"
        disabled={explain.phase === 'loading'}
        onClick={() =>
          void explain.run({
            name: focus.name,
            note: focus.note,
            notes: item.teaching,
            vignette: item.vignette,
            role: profile?.role,
          })
        }
      >
        {explain.phase === 'loading' ? 'Asking GLM…' : 'Explain'}
      </button>
      {explain.error ? <p className="banner error">{explain.error}</p> : null}
      {explain.text ? <article className="explanation">{explain.text}</article> : null}
      {explain.phase === 'idle' ? (
        <p className="fine-print">Explain sends the vignette, the catalog note, the teaching line, and your role. It does not run until you click.</p>
      ) : null}
    </aside>
  )
}
