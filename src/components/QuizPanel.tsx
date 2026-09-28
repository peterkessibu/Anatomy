import { catalogById } from '../catalog.ts'
import type { QuizQuestion } from '../lib/quiz.ts'

type QuizPanelProps = {
  questions: QuizQuestion[]
  index: number
  picked: string | null
  score: number
  finished: boolean
  onPick: (id: string) => void
  onNext: () => void
  onRestart: () => void
  onStudy: () => void
}

export function QuizPanel({
  questions,
  index,
  picked,
  score,
  finished,
  onPick,
  onNext,
  onRestart,
  onStudy,
}: QuizPanelProps) {
  if (finished) {
    return (
      <aside className="panel detail-panel">
        <p className="eyebrow">Quiz</p>
        <h2>
          {score} / {questions.length}
        </h2>
        <p className="catalog-note">Score stays on this device. Nothing is uploaded.</p>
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
  const answerName = catalogById[question.answerId]?.name ?? question.answerId

  return (
    <aside className="panel detail-panel">
      <p className="eyebrow">
        Question {index + 1} of {questions.length} · score {score}
      </p>
      <h2>Name the highlighted structure</h2>
      <p className="catalog-note">Gold highlight on the model. Use Explode if it sits inside the cage.</p>
      <div className="choices">
        {question.choiceIds.map((id) => {
          const name = catalogById[id]?.name ?? id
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
          <button type="button" className="explain" onClick={onNext}>
            {index + 1 === questions.length ? 'See score' : 'Next'}
          </button>
        </div>
      ) : null}
    </aside>
  )
}
