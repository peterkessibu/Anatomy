import { catalogById } from '../catalog.ts'
import { choiceLabel, type QuizKind, type QuizQuestion } from '../lib/quiz.ts'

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
  kind: QuizKind
  onKind: (kind: QuizKind) => void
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
  kind,
  onKind,
}: QuizPanelProps) {
  if (finished) {
    return (
      <aside className="panel detail-panel">
        <p className="eyebrow">Quiz</p>
        <h2>
          {score} / {questions.length}
        </h2>
        <p className="catalog-note">
          Score stays on this device. Correct answers are scheduled later in Review. Misses come due again in about 10
          minutes.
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
  if (!question) {
    return (
      <aside className="panel detail-panel">
        <h2>No questions in this pack</h2>
        <p className="catalog-note">
          {kind === 'side'
            ? 'This pack has no left/right pairs. Try Full body or Upper limb.'
            : 'Switch packs or return to study.'}
        </p>
        <button type="button" onClick={onStudy}>
          Back to study
        </button>
      </aside>
    )
  }
  const answerName =
    question.kind === 'side'
      ? `${question.correctChoice === 'left' ? 'Left' : 'Right'} · ${catalogById[question.answerId]?.name ?? question.answerId}`
      : (catalogById[question.answerId]?.name ?? question.answerId)

  return (
    <aside className="panel detail-panel">
      <div className="kind-switch">
        <button type="button" aria-pressed={kind === 'name'} onClick={() => onKind('name')}>
          Name
        </button>
        <button type="button" aria-pressed={kind === 'side'} onClick={() => onKind('side')}>
          Which side?
        </button>
      </div>
      <p className="eyebrow">
        Question {index + 1} of {questions.length} · score {score}
      </p>
      <h2>{question.prompt}</h2>
      <p className="catalog-note">Gold highlight on the model. Use Explode if it sits inside the cage.</p>
      <div className="choices">
        {question.choiceIds.map((id) => {
          const name = choiceLabel(question, id, (structureId) => catalogById[structureId]?.name ?? structureId)
          const correct = id === question.correctChoice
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
          <p className={picked === question.correctChoice ? 'ok' : 'bad'}>
            {picked === question.correctChoice ? 'Correct.' : `Answer: ${answerName}.`}
          </p>
          <button type="button" className="explain" onClick={onNext}>
            {index + 1 === questions.length ? 'See score' : 'Next'}
          </button>
        </div>
      ) : null}
    </aside>
  )
}
