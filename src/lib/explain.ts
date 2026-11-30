import { apiFetch } from './apiFetch.ts'

export type ExplainRequest = {
  name: string
  note: string
  notes: string
  vignette?: string
  role?: string
}

export async function streamExplanation(
  body: ExplainRequest,
  onText: (text: string) => void,
  signal: AbortSignal,
): Promise<void> {
  const response = await apiFetch('/api/explain', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  })

  if (!response.ok) {
    let message = `Explain failed (${response.status}).`
    try {
      const payload: unknown = await response.json()
      if (payload && typeof payload === 'object' && 'error' in payload && typeof payload.error === 'string') {
        message = payload.error
      }
    } catch {
      // The error body was not JSON.
    }
    throw new Error(message)
  }

  if (!response.body) throw new Error('The explanation stream was empty.')

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let accumulated = ''
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    accumulated += decoder.decode(value, { stream: true })
    onText(accumulated)
  }
  accumulated += decoder.decode()
  onText(accumulated)
  if (!accumulated.trim()) throw new Error('The model returned an empty explanation.')
}
