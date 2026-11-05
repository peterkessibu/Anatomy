export type SocraticAsk = {
  id: string
  question: string
}

export type SocraticGrade = {
  correct: boolean
  score: number
  feedback: string
}

async function readError(response: Response, fallback: string): Promise<string> {
  try {
    const payload: unknown = await response.json()
    if (payload && typeof payload === 'object' && 'error' in payload && typeof payload.error === 'string') {
      return payload.error
    }
  } catch {
    // The error body was not JSON.
  }
  return fallback
}

export async function askSocratic(body: { name: string; note: string }, signal: AbortSignal): Promise<SocraticAsk> {
  const response = await fetch('/api/socratic', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'ask', name: body.name, note: body.note }),
    signal,
  })
  if (!response.ok) throw new Error(await readError(response, `Could not ask the model (${response.status}).`))
  const payload: unknown = await response.json()
  if (!payload || typeof payload !== 'object') throw new Error('The model returned an unreadable question.')
  const record = payload as Partial<SocraticAsk>
  if (typeof record.id !== 'string' || typeof record.question !== 'string' || !record.question.trim()) {
    throw new Error('The model returned an unreadable question.')
  }
  return { id: record.id, question: record.question }
}

export async function gradeSocratic(body: { id: string; answer: string }, signal: AbortSignal): Promise<SocraticGrade> {
  const response = await fetch('/api/socratic', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'grade', id: body.id, answer: body.answer }),
    signal,
  })
  if (!response.ok) throw new Error(await readError(response, `Could not grade the answer (${response.status}).`))
  const payload: unknown = await response.json()
  if (!payload || typeof payload !== 'object') throw new Error('The model returned an unreadable grade.')
  const record = payload as Partial<SocraticGrade>
  if (typeof record.feedback !== 'string' || typeof record.score !== 'number' || typeof record.correct !== 'boolean') {
    throw new Error('The model returned an unreadable grade.')
  }
  return { correct: record.correct, score: record.score, feedback: record.feedback }
}
