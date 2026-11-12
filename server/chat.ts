import type { IncomingMessage, ServerResponse } from 'node:http'
import { learnerContext } from '../src/lib/userProfile.ts'
import { chatStream, type ChatOptions, type ChatTurn, type TogetherConfig } from './together.ts'

/** Turns kept from the conversation. Older turns are dropped before the request. */
export const MAX_TURNS = 12
const MAX_TURN_CHARS = 2000
const MAX_BODY_BYTES = 40_000

export const CHAT_SYSTEM = `You are Mambo, the anatomy guide inside Anatomy Lab, a 3D study bench.
Answer questions about human anatomy for medical students, clinicians, and lecturers.
Be accurate and concise: a short paragraph, or a short list when the answer is a set of items.
Use standard anatomical terms and explain them in plain words the first time.
When a structure on the bench is named below, treat "this" or "it" as that structure.
You may connect anatomy to common clinical relevance, but do not diagnose, and do not give personal medical advice. If someone asks about their own symptoms, tell them to see a clinician.
If a question is not about anatomy, physiology, or the lab, say briefly that you only help with anatomy.
Do not invent citations or measurements. If you are not sure, say so.
Write plain text without markdown headings.`

export type ChatContext = {
  structure: string
  note: string
  role: string
}

export type ChatRequest = {
  history: ChatTurn[]
  context: ChatContext
}

function clip(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

/** Validates the browser's body. Throws with a message the student can read. */
export function parseChatRequest(raw: string): ChatRequest {
  const parsed: unknown = JSON.parse(raw)
  if (!parsed || typeof parsed !== 'object') throw new Error('Expected a JSON object.')
  const body = parsed as Record<string, unknown>
  const turns = Array.isArray(body.messages) ? body.messages : []
  const history: ChatTurn[] = []
  for (const turn of turns.slice(-MAX_TURNS)) {
    if (!turn || typeof turn !== 'object') continue
    const record = turn as Record<string, unknown>
    const role = record.role === 'assistant' ? 'assistant' : record.role === 'user' ? 'user' : null
    const content = clip(record.content, MAX_TURN_CHARS)
    if (role && content) history.push({ role, content })
  }
  // The model expects the conversation to start with the user and end with the latest question.
  while (history.length && history[0]!.role !== 'user') history.shift()
  if (!history.length || history.at(-1)!.role !== 'user') throw new Error('Ask a question first.')
  const context = body.context && typeof body.context === 'object' ? (body.context as Record<string, unknown>) : {}
  return {
    history,
    context: {
      structure: clip(context.structure, 160),
      note: clip(context.note, 1200),
      role: clip(context.role, 40),
    },
  }
}

export function chatSystem(context: ChatContext): string {
  const lines = [CHAT_SYSTEM]
  const learner = learnerContext(context.role)
  if (learner) lines.push('', learner)
  if (context.structure) {
    lines.push('', `On the bench now: ${context.structure}.`)
    if (context.note) lines.push(`Catalog note for it: ${context.note}`)
  }
  return lines.join('\n')
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0
    req.on('data', (chunk: Buffer) => {
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        reject(new Error('The conversation is too long. Start a new chat.'))
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(payload))
}

function errorText(error: unknown): string {
  return error instanceof Error && error.message ? error.message.slice(0, 400) : 'The model request failed.'
}

type Stream = (config: TogetherConfig, options: ChatOptions) => AsyncGenerator<string>

/** POST /api/chat streams the answer as plain text. */
export async function handleChat(req: IncomingMessage, res: ServerResponse, config: TogetherConfig, stream: Stream = chatStream) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Use POST /api/chat.' })
    return
  }
  if (!config.apiKey) {
    sendJson(res, 503, { error: 'TOGETHER_API_KEY is not set. Add it to .env.local and restart the dev server.' })
    return
  }

  let request: ChatRequest
  try {
    request = parseChatRequest(await readBody(req))
  } catch (error) {
    sendJson(res, 400, { error: errorText(error) })
    return
  }

  let started = false
  try {
    for await (const text of stream(config, {
      system: chatSystem(request.context),
      history: request.history,
      temperature: 0.4,
      maxTokens: 1000,
    })) {
      if (!text) continue
      if (!started) {
        res.statusCode = 200
        res.setHeader('Content-Type', 'text/plain; charset=utf-8')
        res.setHeader('Cache-Control', 'no-store')
        started = true
      }
      res.write(text)
    }
    if (!started) {
      sendJson(res, 502, { error: 'The model returned an empty answer.' })
      return
    }
    res.end()
  } catch (error) {
    if (started) {
      res.end()
      return
    }
    sendJson(res, 502, { error: errorText(error) })
  }
}
