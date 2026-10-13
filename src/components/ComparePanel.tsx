import type { Comparison, LateralityQuestion, PathologyQuestion } from '../lib/compare.ts'
import { packById } from '../lib/packs.ts'
import { useExplain } from '../lib/useExplain.ts'
import { useUserProfile } from '../lib/userProfileContext.ts'

type CompareKind = 'laterality' | 'pathology'

type CompareListProps = {
  kind: CompareKind
  comparisons: Comparison[]
  activeId: string | null
  onKind: (kind: CompareKind) => void
  onSelect: (id: string) => void
}

export function CompareList({ kind, comparisons, activeId, onKind, onSelect }: CompareListProps) {
  return (
    <aside className="panel list-panel">
      <div className="submodes" role="tablist" aria-label="Compare type">
        <button type="button" role="tab" aria-selected={kind === 'laterality'} onClick={() => onKind('laterality')}>
          Laterality
        </button>
        <button type="button" role="tab" aria-selected={kind === 'pathology'} onClick={() => onKind('pathology')}>
          Pathology
        </button>
      </div>
      {kind === 'pathology' ? (
        <ul className="schedule-list">
          {comparisons.map((item) => (
            <li key={item.id}>
              <button type="button" className={item.id === activeId ? 'is-selected' : ''} onClick={() => onSelect(item.id)}>
                <strong>{item.title}</strong>
                <small>{packById[item.pack].label}</small>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="catalog-note list-copy">
          The drill highlights one side of a pair in the current pack. Full body, Upper limb, Lower limb, Skull, and Neuro have
          left/right structures.
        </p>
      )}
    </aside>
  )
}

type PathologyBrowseProps = {
  comparison: Comparison
  showPathology: boolean
  onToggle: (show: boolean) => void
  onDrill: () => void
}

export function PathologyBrowse({ comparison, showPathology, onToggle, onDrill }: PathologyBrowseProps) {
  const explain = useExplain()
  const { profile } = useUserProfile()
  return (
    <aside className="panel detail-panel">
      <p className="eyebrow">Healthy vs pathology</p>
      <h2>{comparison.title}</h2>
      <p className="catalog-note">{comparison.note}</p>
      <div className="submodes" role="tablist" aria-label="Model state">
        <button type="button" role="tab" aria-selected={!showPathology} onClick={() => onToggle(false)}>
          Healthy
        </button>
        <button type="button" role="tab" aria-selected={showPathology} onClick={() => onToggle(true)}>
          Pathology
        </button>
      </div>
      <div className="quiz-actions">
        <button
          type="button"
          className="explain"
          disabled={explain.phase === 'loading'}
          onClick={() =>
            void explain.run({
              name: comparison.title,
              note: comparison.note,
              notes: '',
              vignette: `Compare the healthy ${comparison.structureId.replaceAll('_', ' ')} with this schematic finding: ${comparison.title}. ${comparison.note}`,
              role: profile?.role,
            })
          }
        >
          {explain.phase === 'loading' ? 'Asking Gemini…' : 'Explain'}
        </button>
        <button type="button" onClick={onDrill}>
          Start drill
        </button>
      </div>
      {explain.error ? <p className="banner error">{explain.error}</p> : null}
      {explain.text ? <article className="explanation">{explain.text}</article> : null}
    </aside>
  )
}

type LateralityIdleProps = {
  pairCount: number
  onStart: () => void
}

export function LateralityIdle({ pairCount, onStart }: LateralityIdleProps) {
  return (
    <aside className="panel detail-panel">
      <p className="eyebrow">Left / right</p>
      <h2>Which side is highlighted?</h2>
      <p className="catalog-note">
        {pairCount
          ? `${pairCount} sides can be asked in this pack. The answer is recorded in the review deck.`
          : 'This pack has no left/right pair. Switch to Full body, Upper limb, Lower limb, Skull, or Neuro.'}
      </p>
      <button type="button" className="explain" onClick={onStart} disabled={!pairCount}>
        Start drill
      </button>
    </aside>
  )
}

type LateralityDrillProps = {
  question: LateralityQuestion
  index: number
  total: number
  score: number
  picked: 'left' | 'right' | null
  onPick: (side: 'left' | 'right') => void
  onNext: () => void
}

export function LateralityDrill({ question, index, total, score, picked, onPick, onNext }: LateralityDrillProps) {
  const correct = picked === question.side
  return (
    <aside className="panel detail-panel">
      <p className="eyebrow">
        Laterality · {index + 1} of {total} · score {score}
      </p>
      <h2>Which side is highlighted?</h2>
      <div className="choices">
        {(['left', 'right'] as const).map((side) => {
          const className = picked ? (side === question.side ? 'is-correct' : side === picked ? 'is-wrong' : '') : ''
          return (
            <button key={side} type="button" className={className} disabled={picked !== null} onClick={() => onPick(side)}>
              {side === 'left' ? 'Left' : 'Right'}
            </button>
          )
        })}
      </div>
      {picked ? (
        <div className="quiz-actions">
          <p className={correct ? 'ok' : 'bad'}>{correct ? 'Correct.' : `Answer: ${question.name}.`}</p>
          <button type="button" className="explain" onClick={onNext}>
            {index + 1 === total ? 'See score' : 'Next'}
          </button>
        </div>
      ) : null}
    </aside>
  )
}

type PathologyDrillProps = {
  question: PathologyQuestion
  title: string
  note: string
  index: number
  total: number
  score: number
  picked: 'healthy' | 'pathology' | null
  onPick: (choice: 'healthy' | 'pathology') => void
  onNext: () => void
}

export function PathologyDrill({ question, title, note, index, total, score, picked, onPick, onNext }: PathologyDrillProps) {
  const answer = question.showPathology ? 'pathology' : 'healthy'
  const correct = picked === answer
  return (
    <aside className="panel detail-panel">
      <p className="eyebrow">
        Pathology · {index + 1} of {total} · score {score}
      </p>
      <h2>Healthy or pathological?</h2>
      <p className="catalog-note">The model is showing one version. The name stays hidden until you answer.</p>
      <div className="choices">
        {(['healthy', 'pathology'] as const).map((choice) => {
          const className = picked ? (choice === answer ? 'is-correct' : choice === picked ? 'is-wrong' : '') : ''
          return (
            <button key={choice} type="button" className={className} disabled={picked !== null} onClick={() => onPick(choice)}>
              {choice === 'healthy' ? 'Healthy' : 'Pathology'}
            </button>
          )
        })}
      </div>
      {picked ? (
        <div className="quiz-actions">
          <p className={correct ? 'ok' : 'bad'}>{correct ? `Correct. ${title}.` : `Answer: ${title}.`}</p>
          <p className="catalog-note">{note}</p>
          <button type="button" className="explain" onClick={onNext}>
            {index + 1 === total ? 'See score' : 'Next'}
          </button>
        </div>
      ) : null}
    </aside>
  )
}

type CompareScoreProps = {
  score: number
  total: number
  onAgain: () => void
  onBrowse: () => void
}

export function CompareScore({ score, total, onAgain, onBrowse }: CompareScoreProps) {
  return (
    <aside className="panel detail-panel">
      <p className="eyebrow">Compare</p>
      <h2>
        {score} / {total}
      </h2>
      <p className="catalog-note">Answers were saved to the review deck on this browser.</p>
      <div className="quiz-actions">
        <button type="button" className="explain" onClick={onAgain}>
          Drill again
        </button>
        <button type="button" onClick={onBrowse}>
          Browse
        </button>
      </div>
    </aside>
  )
}
