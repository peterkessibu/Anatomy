import type { QuizQuestion } from '../lib/quiz.ts'

type QuizPanelProps = {
  eyebrow: string
  questions: QuizQuestion[]
  index: number
  picked: string | null
  score: number
  finished: boolean
  scheduleNote: string | null
  nameFor: (id: string) => string
  onPick: (id: string) => void
  onNext: () => void
  onRestart: () => void
  onStudy: () => void
}

export function QuizPanel({
  eyebrow,
  questions,
  index,
  picked,
  score,
  finished,
  scheduleNote,
  nameFor,
  onPick,
  onNext,
  onRestart,
  onStudy,
}: QuizPanelProps) {
  if (!questions.length) {
    return (
      <aside className="panel detail-panel">
        <p className="eyebrow">{eyebrow}</p>
        <h2>Nothing to ask</h2>
        <p className="catalog-note">This pack has no quiz structures yet. Switch packs or study the list.</p>
        <button type="button" onClick={onStudy}>
          Back to study
        </button>
      </aside>
    )
  }

  if (finished) {
    return (
      <aside className="panel detail-panel">
        <p className="eyebrow">{eyebrow}</p>
        <h2>
          {score} / {questions.length}
        </h2>
        <p className="catalog-note">
          Each answer was written into the spaced-repetition deck in this browser. Missed structures stay due now.
          Correct ones return on the SM-2 interval.
        </p>
        <div className="quiz-actions">
          <button type="button" className="explain" onClick={onRestart}>
            New quiz
          </button>
          <button type="button" onClick={onStudy}>
            Back to study
          </button>
        </div>
      </aside>
    )
  }

  const question = questions[index]
  if (!question) return null
  const answerName = nameFor(question.answerId)

  return (
    <aside className="panel detail-panel">
      <p className="eyebrow">
        {eyebrow} · {index + 1} of {questions.length} · score {score}
      </p>
      <h2>Name the highlighted structure</h2>
      <p className="catalog-note">Gold highlight on the model. Peel a layer or explode the view if it is tucked away.</p>
      <div className="choices">
        {question.choiceIds.map((id) => {
          const name = nameFor(id)
          const correct = id === question.answerId
          const chosen = id === picked
          const className = picked ? (correct ? 'is-correct' : chosen ? 'is-wrong' : '') : ''
          return (
            <button key={id} type="button" className={className} disabled={picked !== null} onClick={() => onPick(id)}>
              {name}
            </button>
          )
        })}
      </div>
      {picked ? (
        <div className="quiz-actions">
          <p className={picked === question.answerId ? 'ok' : 'bad'}>
            {picked === question.answerId ? 'Correct.' : `Answer: ${answerName}.`}
          </p>
          {scheduleNote ? <p className="fine-print schedule-note">{scheduleNote}</p> : null}
          <button type="button" className="explain" onClick={onNext}>
            {index + 1 === questions.length ? 'See score' : 'Next'}
          </button>
        </div>
      ) : null}
    </aside>
  )
}
