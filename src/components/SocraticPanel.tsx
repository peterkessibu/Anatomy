import { useState } from 'react'
import type { Structure } from '../catalog.ts'
import { askSocratic, gradeSocratic, type Verdict } from '../lib/socratic.ts'

type SocraticPanelProps = {
  packName: string
  structures: Structure[]
}

export function SocraticPanel({ packName, structures }: SocraticPanelProps) {
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState('')
  const [phase, setPhase] = useState<'idle' | 'asking' | 'ready' | 'grading' | 'graded' | 'error'>('idle')
  const [error, setError] = useState<string | null>(null)
  const [verdict, setVerdict] = useState<Verdict | null>(null)
  const [rationale, setRationale] = useState('')

  const payload = structures
    .filter((structure) => structure.system !== 'covering')
    .slice(0, 12)
    .map((structure) => ({ name: structure.name, note: structure.note }))

  async function ask() {
    setPhase('asking')
    setError(null)
    setVerdict(null)
    setRationale('')
    setAnswer('')
    try {
      const next = await askSocratic(payload, packName)
      setQuestion(next)
      setPhase('ready')
    } catch (caught) {
      setPhase('error')
      setError(caught instanceof Error ? caught.message : 'Could not reach Gemini.')
    }
  }

  async function grade() {
    setPhase('grading')
    setError(null)
    try {
      const result = await gradeSocratic(question, answer, payload)
      setVerdict(result.verdict)
      setRationale(result.rationale)
      setPhase('graded')
    } catch (caught) {
      setPhase('error')
      setError(caught instanceof Error ? caught.message : 'Could not reach Gemini.')
    }
  }

  return (
    <aside className="panel detail-panel">
      <p className="eyebrow">Socratic · {packName}</p>
      <h2>{question || 'A question from this pack'}</h2>
      <p className="catalog-note">
        Gemini writes one free-text question from the pack catalog, then grades your answer. Nothing is sent until you
        click.
      </p>
      <button type="button" onClick={() => void ask()} disabled={phase === 'asking' || phase === 'grading'}>
        {phase === 'asking' ? 'Writing…' : question ? 'New question' : 'Ask Gemini'}
      </button>
      {question ? (
        <label className="notes">
          <span>Your answer</span>
          <textarea value={answer} rows={4} onChange={(event) => setAnswer(event.target.value)} />
        </label>
      ) : null}
      {question ? (
        <button type="button" className="explain" onClick={() => void grade()} disabled={!answer.trim() || phase === 'grading'}>
          {phase === 'grading' ? 'Grading…' : 'Grade answer'}
        </button>
      ) : null}
      {error ? <p className="banner error">{error}</p> : null}
      {verdict ? (
        <article className="explanation">
          <p className={verdict === 'incorrect' ? 'bad' : 'ok'}>{verdict}</p>
          <p>{rationale}</p>
        </article>
      ) : null}
    </aside>
  )
}
