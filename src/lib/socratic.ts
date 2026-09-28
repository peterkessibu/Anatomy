export type Verdict = 'correct' | 'partial' | 'incorrect'

export type GradeResult = {
  verdict: Verdict
  rationale: string
}

async function readError(response: Response): Promise<string> {
  try {
    const payload: unknown = await response.json()
    if (payload && typeof payload === 'object' && 'error' in payload && typeof payload.error === 'string') {
      return payload.error
    }
  } catch {
    // Not JSON.
  }
  return `Request failed (${response.status}).`
}

export async function askSocratic(structures: { name: string; note: string }[], pack: string): Promise<string> {
  const response = await fetch('/api/socratic/ask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pack, structures }),
  })
  if (!response.ok) throw new Error(await readError(response))
  const payload: unknown = await response.json()
  if (!payload || typeof payload !== 'object' || !('question' in payload) || typeof payload.question !== 'string') {
    throw new Error('Gemini did not return a question.')
  }
  return payload.question
}

export async function gradeSocratic(
  question: string,
  answer: string,
  structures: { name: string; note: string }[],
): Promise<GradeResult> {
  const response = await fetch('/api/socratic/grade', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question, answer, structures }),
  })
  if (!response.ok) throw new Error(await readError(response))
  const payload: unknown = await response.json()
  if (!payload || typeof payload !== 'object') throw new Error('Gemini did not return a grade.')
  const verdict = 'verdict' in payload ? payload.verdict : ''
  const rationale = 'rationale' in payload && typeof payload.rationale === 'string' ? payload.rationale : ''
  if (verdict !== 'correct' && verdict !== 'partial' && verdict !== 'incorrect') {
    throw new Error('Gemini returned an unexpected grade.')
  }
  return { verdict, rationale }
}
