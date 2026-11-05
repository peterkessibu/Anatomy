import { useEffect, useRef, useState } from 'react'
import { streamExplanation, type ExplainRequest } from './explain.ts'

type ExplainPhase = 'idle' | 'loading' | 'done' | 'error'

export function useExplain() {
  const [phase, setPhase] = useState<ExplainPhase>('idle')
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => () => abortRef.current?.abort(), [])

  async function run(body: ExplainRequest) {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setPhase('loading')
    setError(null)
    setText('')
    try {
      await streamExplanation(
        body,
        (next) => {
          setText(next)
          setPhase('loading')
        },
        controller.signal,
      )
      setPhase('done')
    } catch (caught) {
      if (controller.signal.aborted) return
      setPhase('error')
      setError(caught instanceof Error ? caught.message : 'Could not reach the model.')
    }
  }

  function reset() {
    abortRef.current?.abort()
    setPhase('idle')
    setText('')
    setError(null)
  }

  return { phase, text, error, run, reset }
}
