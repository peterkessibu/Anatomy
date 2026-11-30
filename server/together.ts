/** Together AI chat completions. See https://docs.together.ai/reference/chat-completions-1 */
export const TOGETHER_URL = 'https://api.together.ai/v1/chat/completions'
export const DEFAULT_MODEL = 'zai-org/GLM-5.3'

export type TogetherConfig = {
  apiKey: string
  model: string
}

export type ChatTurn = { role: 'user' | 'assistant'; content: string }

export type ChatOptions = {
  system: string
  /** One user message. Ignored when `history` is given. */
  prompt?: string
  /** A whole conversation, oldest first, ending with the user's latest turn. */
  history?: ChatTurn[]
  temperature: number
  maxTokens: number
  json?: boolean
}

type Fetch = typeof fetch

function requestBody(config: TogetherConfig, options: ChatOptions, stream: boolean) {
  return JSON.stringify({
    model: config.model,
    messages: [
      { role: 'system', content: options.system },
      ...(options.history?.length ? options.history : [{ role: 'user', content: options.prompt ?? '' }]),
    ],
    temperature: options.temperature,
    max_tokens: options.maxTokens,
    // GLM-5.3 cannot turn thinking off, and `reasoning: { enabled: false }` is ignored. Low effort
    // keeps the thinking to a few tokens, so it no longer eats the answer budget.
    reasoning_effort: 'low',
    ...(options.json ? { response_format: { type: 'json_object' } } : {}),
    ...(stream ? { stream: true } : {}),
  })
}

/** A failed Together AI request, with the HTTP status so callers can explain a rejected key. */
export class TogetherError extends Error {
  readonly status: number
  constructor(message: string, status: number) {
    super(message)
    this.name = 'TogetherError'
    this.status = status
  }
}

async function post(config: TogetherConfig, body: string, fetcher: Fetch): Promise<Response> {
  const response = await fetcher(TOGETHER_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.apiKey}`, 'Content-Type': 'application/json' },
    body,
  })
  if (!response.ok) {
    const text = await response.text().catch(() => '')
    let message = ''
    try {
      const parsed = JSON.parse(text) as { error?: { message?: string } | string }
      message = typeof parsed.error === 'string' ? parsed.error : parsed.error?.message ?? ''
    } catch {
      message = text
    }
    throw new TogetherError(message.trim().slice(0, 400) || `Together AI returned ${response.status}.`, response.status)
  }
  return response
}

/** GLM can still wrap its reasoning in think tags. Only the answer is kept. */
export function stripThinking(text: string): string {
  return text.replace(/<think>[\s\S]*?(<\/think>|$)/g, '').trim()
}

export async function chat(config: TogetherConfig, options: ChatOptions, fetcher: Fetch = fetch): Promise<string> {
  const response = await post(config, requestBody(config, options, false), fetcher)
  const body = (await response.json()) as { choices?: { message?: { content?: string | null } }[] }
  return stripThinking(body.choices?.[0]?.message?.content ?? '')
}

/** Splits server-sent events into the text of each content delta. */
export function sseParser(): (chunk: string) => string[] {
  let buffer = ''
  return (chunk) => {
    buffer += chunk
    const lines = buffer.split(/\r?\n/)
    buffer = lines.pop() ?? ''
    const texts: string[] = []
    for (const line of lines) {
      if (!line.startsWith('data:')) continue
      const data = line.slice(5).trim()
      if (!data || data === '[DONE]') continue
      try {
        const event = JSON.parse(data) as { choices?: { delta?: { content?: string | null } }[] }
        const text = event.choices?.[0]?.delta?.content
        if (text) texts.push(text)
      } catch {
        /* A malformed event is skipped. */
      }
    }
    return texts
  }
}

export async function* chatStream(config: TogetherConfig, options: ChatOptions, fetcher: Fetch = fetch): AsyncGenerator<string> {
  const response = await post(config, requestBody(config, options, true), fetcher)
  if (!response.body) return
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  const parse = sseParser()
  let thinking = false
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    for (let text of parse(value)) {
      if (thinking || text.includes('<think>')) {
        const close = text.indexOf('</think>')
        thinking = close < 0
        text = close < 0 ? '' : text.slice(close + '</think>'.length)
      }
      if (text) yield text
    }
  }
}
