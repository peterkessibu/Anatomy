import { useEffect, useRef, useState } from 'react'
import type { Structure } from '../catalog.ts'
import { askSocratic, gradeSocratic, type SocraticGrade } from '../lib/socratic.ts'

type SocraticPanelProps = {
  structure: Structure
  onGraded: (score: number) => void
}

type Phase = 'idle' | 'asking' | 'ready' | 'grading' | 'done' | 'error'

export function SocraticPanel({ structure, onGraded }: SocraticPanelProps) {
  const [phase, setPhase] = useState<Phase>('idle')
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState('')
  const [grade, setGrade] = useState<SocraticGrade | null>(null)
  const [error, setError] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => () => abortRef.current?.abort(), [])

  useEffect(() => {
    abortRef.current?.abort()
    setPhase('idle')
    setSessionId(null)
    setQuestion('')
    setAnswer('')
    setGrade(null)
    setError(null)
  }, [structure.id])

  async function ask() {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setPhase('asking')
    setError(null)
    setGrade(null)
    setAnswer('')
    try {
      const next = await askSocratic({ name: structure.name, note: structure.note }, controller.signal)
      if (controller.signal.aborted) return
      setSessionId(next.id)
      setQuestion(next.question)
      setPhase('ready')
    } catch (caught) {
      if (controller.signal.aborted) return
      setPhase('error')
      setError(caught instanceof Error ? caught.message : 'Could not reach the model.')
    }
  }

  async function submit() {
    if (!sessionId || !answer.trim()) return
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setPhase('grading')
    setError(null)
    try {
      const result = await gradeSocratic({ id: sessionId, answer }, controller.signal)
      if (controller.signal.aborted) return
      setGrade(result)
      setPhase('done')
      onGraded(result.score)
    } catch (caught) {
      if (controller.signal.aborted) return
      setPhase('error')
      setError(caught instanceof Error ? caught.message : 'Could not grade the answer.')
    }
  }

  return (
    <aside className="panel detail-panel">
      <p className="eyebrow">Socratic · {structure.region}</p>
      <h2>{structure.name}</h2>
      <p className="catalog-note">
        GLM writes a free-text question from the catalog note and grades your answer. The key stays on the server.
        The score is stored in the review deck.
      </p>
      {question ? <article className="explanation question-card">{question}</article> : null}
      {phase === 'ready' || phase === 'grading' || phase === 'done' ? (
        <label className="notes">
          <span>Your answer</span>
          <textarea
            value={answer}
            onChange={(event) => setAnswer(event.target.value)}
            placeholder="A few sentences. Graded only after you submit."
            rows={5}
            disabled={phase !== 'ready'}
          />
        </label>
      ) : null}
      <div className="quiz-actions">
        {phase !== 'ready' && phase !== 'grading' ? (
          <button type="button" className="explain" onClick={() => void ask()} disabled={phase === 'asking'}>
            {phase === 'asking' ? 'Writing a question…' : question ? 'Next question' : 'Ask a question'}
          </button>
        ) : (
          <button type="button" className="explain" onClick={() => void submit()} disabled={phase === 'grading' || !answer.trim()}>
            {phase === 'grading' ? 'Grading…' : 'Submit answer'}
          </button>
        )}
      </div>
      {error ? <p className="banner error">{error}</p> : null}
      {grade ? (
        <article className="explanation">
          <p className={grade.correct ? 'ok' : 'bad'}>
            {grade.score} / 5 · {grade.correct ? 'Passed into the deck.' : 'Marked again in the deck.'}
          </p>
          {grade.feedback}
        </article>
      ) : null}
      {phase === 'idle' ? (
        <p className="fine-print">Select any structure, then ask. Generation and grading both use POST /api/socratic.</p>
      ) : null}
    </aside>
  )
}
