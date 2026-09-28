import { catalogById } from '../catalog.ts'
import type { Grade } from '../lib/srs.ts'

type ReviewPanelProps = {
  cardId: string | null
  dueCount: number
  revealed: boolean
  onReveal: () => void
  onGrade: (grade: Grade) => void
  onQueue: () => void
}

const grades: { id: Grade; label: string }[] = [
  { id: 'again', label: 'Again' },
  { id: 'hard', label: 'Hard' },
  { id: 'good', label: 'Good' },
  { id: 'easy', label: 'Easy' },
]

export function ReviewPanel({ cardId, dueCount, revealed, onReveal, onGrade, onQueue }: ReviewPanelProps) {
  const structure = cardId ? catalogById[cardId] : undefined
  return (
    <aside className="panel detail-panel">
      <p className="eyebrow">Due today · {dueCount}</p>
      {!structure ? (
        <>
          <h2>Nothing due</h2>
          <p className="catalog-note">
            Quiz answers fill this deck. Misses are due again in about 10 minutes. Good answers wait at least a day.
          </p>
          <button type="button" className="explain" onClick={onQueue}>
            Queue this pack
          </button>
        </>
      ) : (
        <>
          <h2>{revealed ? structure.name : 'Which structure is highlighted?'}</h2>
          {revealed ? <p className="catalog-note">{structure.note}</p> : <p className="catalog-note">Recall it, then reveal.</p>}
          {!revealed ? (
            <button type="button" className="explain" onClick={onReveal}>
              Reveal
            </button>
          ) : (
            <div className="grade-row">
              {grades.map((grade) => (
                <button key={grade.id} type="button" className={grade.id === 'good' ? 'explain' : ''} onClick={() => onGrade(grade.id)}>
                  {grade.label}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </aside>
  )
}
