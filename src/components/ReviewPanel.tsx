import type { SrsCard } from '../lib/srs.ts'
import { duePhrase } from '../lib/srs.ts'

type ReviewListProps = {
  due: SrsCard[]
  later: SrsCard[]
  nameFor: (card: SrsCard) => string
}

export function ReviewList({ due, later, nameFor }: ReviewListProps) {
  return (
    <aside className="panel list-panel">
      <h2>Due today</h2>
      {due.length ? (
        <ul className="schedule-list">
          {due.map((card) => (
            <li key={card.key}>
              <strong>{nameFor(card)}</strong>
              <small>{duePhrase(card)}</small>
            </li>
          ))}
        </ul>
      ) : (
        <p className="catalog-note list-copy">Nothing is due. Miss a quiz item and it stays in this list.</p>
      )}
      <h2>Scheduled</h2>
      {later.length ? (
        <ul className="schedule-list">
          {later.slice(0, 12).map((card) => (
            <li key={card.key}>
              <strong>{nameFor(card)}</strong>
              <small>{duePhrase(card)}</small>
            </li>
          ))}
        </ul>
      ) : (
        <p className="catalog-note list-copy">Correct answers land here with an SM-2 interval.</p>
      )}
    </aside>
  )
}

type ReviewPanelProps = {
  dueCount: number
  deckSize: number
  onStart: () => void
  onClear: () => void
}

export function ReviewPanel({ dueCount, deckSize, onStart, onClear }: ReviewPanelProps) {
  return (
    <aside className="panel detail-panel">
      <p className="eyebrow">Spaced repetition</p>
      <h2>{dueCount ? `${dueCount} due today` : 'Deck is clear'}</h2>
      <p className="catalog-note">
        Quiz, laterality, and Socratic scores update an Anki-style SM-2 deck in this browser. A miss stays due now. A
        correct answer is due tomorrow, then in six days, then by the ease factor. Nothing is uploaded.
      </p>
      <p className="fine-print">{deckSize} card{deckSize === 1 ? '' : 's'} stored in anatomy-lab.srs.v1.</p>
      <div className="quiz-actions">
        <button type="button" className="explain" onClick={onStart} disabled={!dueCount}>
          Review due
        </button>
        <button type="button" onClick={onClear} disabled={!deckSize}>
          Clear deck
        </button>
      </div>
    </aside>
  )
}
