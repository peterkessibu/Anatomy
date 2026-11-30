import { apiFetch } from './apiFetch.ts'

export type ChatMessage = { role: 'user' | 'assistant'; content: string }

export type ChatContext = {
  /** Name of the structure on the bench, so "this" has a meaning. */
  structure?: string
  note?: string
  role?: string
}

/** Streams the assistant's reply to the conversation. `onText` receives the whole reply so far. */
export async function streamChat(
  messages: ChatMessage[],
  context: ChatContext,
  onText: (text: string) => void,
  signal: AbortSignal,
): Promise<string> {
  const response = await apiFetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, context }),
    signal,
  })

  if (!response.ok) {
    let message = `Chat failed (${response.status}).`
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
  if (!response.body) throw new Error('The answer stream was empty.')

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let text = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    text += decoder.decode(value, { stream: true })
    onText(text)
  }
  text += decoder.decode()
  onText(text)
  if (!text.trim()) throw new Error('The model returned an empty answer.')
  return text
}
