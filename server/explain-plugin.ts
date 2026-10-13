import { GoogleGenAI } from '@google/genai'
import { randomUUID } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { loadEnv, type Connect, type Plugin } from 'vite'
import { handleLiveToken } from './live-token.ts'
import { learnerContext } from '../src/lib/userProfile.ts'

type ExplainConfig = {
  apiKey: string
  model: string
}

type SocraticSession = {
  id: string
  name: string
  note: string
  question: string
  expected: string
  created: number
  result: { correct: boolean; score: number; feedback: string } | null
}

const sessions = new Map<string, SocraticSession>()
const SESSION_TTL_MS = 45 * 60 * 1000

const EXPLAIN_SYSTEM = `You are an anatomy tutor for first-year medical students.
Explain the requested structure in a calm educational tone.
Ground the answer on the catalog name and catalog note. You may add standard textbook anatomy only when it is consistent with that note.
Do not invent patient history, measurements, or citations. Do not diagnose.
If a teaching vignette is included, connect the anatomy to that vignette and do not add a diagnosis beyond what it already states.
If the student notes conflict with the catalog note, follow the catalog and mention the conflict briefly.
If a learner role is included, match the depth to that role and stay on the catalog note.
Use exactly these section labels, each followed by a short paragraph:
Location
Function
Clinical relevance
Neighboring structures`

const ASK_SYSTEM = `You write one anatomy question at a time for a first-year medical student.
Ground the question on the catalog note. Do not ask for a diagnosis or invent a patient.
The question must be answerable in two or three sentences of free text.
Return only JSON with keys "question" and "expected".
"question" is what the student sees.
"expected" is a short grading rubric the student never sees. List the points a correct answer should include.
Do not put the answer inside "question".`

const GRADE_SYSTEM = `You grade a first-year anatomy answer.
Be fair and specific. Do not invent structures that contradict the catalog note.
Return only JSON with keys "correct" (boolean), "score" (integer 0 through 5), and "feedback" (2 to 4 sentences).
Use 0-2 when the answer misses the main point, 3 when it is partly right, 4 when the expected points are present, 5 when it is complete and precise.
"correct" is true only for scores 4 and 5.
The feedback should teach: name the missing idea if the answer is incomplete.
Do not mention a rubric, and do not shame the student.`

function clip(value: unknown, max: number): string {
  if (typeof value !== 'string') return ''
  return value.trim().slice(0, max)
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    req.on('data', (chunk: Buffer) => {
      chunks.push(chunk)
      if (chunks.reduce((sum, part) => sum + part.length, 0) > 20_000) {
        reject(new Error('Request body is too large.'))
      }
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
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
    return error.message.slice(0, 400)
  }
  return 'Gemini request failed.'
}

function buildPrompt(name: string, note: string, notes: string, vignette: string, role: string): string {
  return [
    role,
    vignette ? `Teaching vignette: ${vignette}` : '',
    `Structure: ${name}`,
    `Catalog note: ${note || '(none provided)'}`,
    `Student notes: ${notes || '(none)'}`,
    '',
    'Write the four sections now. Keep each section to a few sentences.',
  ]
    .filter((line, index) => line !== '' || index > 0)
    .join('\n')
}

function extractJson(text: string): unknown {
  const trimmed = text.trim()
  try {
    return JSON.parse(trimmed)
  } catch {
    const match = trimmed.match(/\{[\s\S]*\}/)
    if (!match) throw new Error('Gemini returned an unreadable response.')
    return JSON.parse(match[0])
  }
}

function pruneSessions(now: number) {
  for (const [id, session] of sessions) {
    if (now - session.created > SESSION_TTL_MS) sessions.delete(id)
  }
  while (sessions.size > 200) {
    const oldest = sessions.keys().next().value
    if (!oldest) break
    sessions.delete(oldest)
  }
}

async function generateJson(config: ExplainConfig, system: string, prompt: string, temperature: number): Promise<unknown> {
  const ai = new GoogleGenAI({ apiKey: config.apiKey })
  const run = (jsonMode: boolean) =>
    ai.models.generateContent({
      model: config.model,
      contents: prompt,
      config: {
        systemInstruction: system,
        temperature,
        maxOutputTokens: 500,
        ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
      },
    })

  let response
  try {
    response = await run(true)
  } catch (error) {
    const message = errorText(error).toLowerCase()
    const retryable = message.includes('mime') || message.includes('json') || message.includes('schema')
    if (!retryable) throw error
    response = await run(false)
  }
  const text = response.text ?? ''
  if (!text.trim()) throw new Error('Gemini returned an empty response.')
  return extractJson(text)
}

async function handleExplain(req: IncomingMessage, res: ServerResponse, config: ExplainConfig) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Use POST /api/explain.' })
    return
  }
  if (!config.apiKey) {
    sendJson(res, 503, {
      error: 'GEMINI_API_KEY is not set. Add it to .env.local and restart the dev server.',
    })
    return
  }

  let name = ''
  let note = ''
  let notes = ''
  let vignette = ''
  let role = ''
  try {
    const parsed: unknown = JSON.parse(await readBody(req))
    if (!parsed || typeof parsed !== 'object') throw new Error('Expected a JSON object.')
    const body = parsed as Record<string, unknown>
    name = clip(body.name, 160)
    note = clip(body.note, 1200)
    notes = clip(body.notes, 2000)
    vignette = clip(body.vignette, 2000)
    role = learnerContext(clip(body.role, 40))
  } catch (error) {
    sendJson(res, 400, { error: errorText(error) || 'Invalid JSON body.' })
    return
  }

  if (!name) {
    sendJson(res, 400, { error: 'A catalog structure name is required.' })
    return
  }

  const ai = new GoogleGenAI({ apiKey: config.apiKey })
  let started = false
  try {
    const stream = await ai.models.generateContentStream({
      model: config.model,
      contents: buildPrompt(name, note, notes, vignette, role),
      config: {
        systemInstruction: EXPLAIN_SYSTEM,
        temperature: 0.4,
        maxOutputTokens: 700,
      },
    })
    for await (const chunk of stream) {
      const text = chunk.text ?? ''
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
      sendJson(res, 502, { error: 'Gemini returned an empty explanation.' })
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

async function handleSocratic(req: IncomingMessage, res: ServerResponse, config: ExplainConfig) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Use POST /api/socratic.' })
    return
  }
  if (!config.apiKey) {
    sendJson(res, 503, {
      error: 'GEMINI_API_KEY is not set. Add it to .env.local and restart the dev server.',
    })
    return
  }

  let action = ''
  let name = ''
  let note = ''
  let id = ''
  let answer = ''
  try {
    const parsed: unknown = JSON.parse(await readBody(req))
    if (!parsed || typeof parsed !== 'object') throw new Error('Expected a JSON object.')
    const body = parsed as Record<string, unknown>
    action = clip(body.action, 20)
    name = clip(body.name, 160)
    note = clip(body.note, 1200)
    id = clip(body.id, 80)
    answer = clip(body.answer, 4000)
  } catch (error) {
    sendJson(res, 400, { error: errorText(error) || 'Invalid JSON body.' })
    return
  }

  const now = Date.now()
  pruneSessions(now)

  try {
    if (action === 'ask') {
      if (!name) {
        sendJson(res, 400, { error: 'A catalog structure name is required.' })
        return
      }
      const payload = await generateJson(
        config,
        ASK_SYSTEM,
        `Structure: ${name}\nCatalog note: ${note || '(none provided)'}\nWrite one question.`,
        0.7,
      )
      if (!payload || typeof payload !== 'object') throw new Error('Gemini returned an unreadable question.')
      const record = payload as Record<string, unknown>
      const question = clip(record.question, 800)
      const expected = clip(record.expected, 1200)
      if (!question || !expected) throw new Error('Gemini returned an unreadable question.')
      const session: SocraticSession = {
        id: randomUUID(),
        name,
        note,
        question,
        expected,
        created: now,
        result: null,
      }
      sessions.set(session.id, session)
      sendJson(res, 200, { id: session.id, question: session.question })
      return
    }

    if (action === 'grade') {
      const session = sessions.get(id)
      if (!session || now - session.created > SESSION_TTL_MS) {
        sendJson(res, 404, { error: 'That question expired. Ask a new one.' })
        return
      }
      if (!answer) {
        sendJson(res, 400, { error: 'Write an answer before submitting.' })
        return
      }
      if (session.result) {
        sendJson(res, 200, session.result)
        return
      }
      const payload = await generateJson(
        config,
        GRADE_SYSTEM,
        [
          `Structure: ${session.name}`,
          `Catalog note: ${session.note || '(none)'}`,
          `Question: ${session.question}`,
          `Points a good answer includes: ${session.expected}`,
          `Student answer: ${answer}`,
        ].join('\n'),
        0.2,
      )
      if (!payload || typeof payload !== 'object') throw new Error('Gemini returned an unreadable grade.')
      const record = payload as Record<string, unknown>
      const rawScore = typeof record.score === 'number' ? record.score : Number(record.score)
      const score = Number.isFinite(rawScore) ? Math.max(0, Math.min(5, Math.round(rawScore))) : 0
      const feedback = clip(record.feedback, 1200) || 'Gemini did not return feedback.'
      const correct = score >= 4
      session.result = { correct, score, feedback }
      sendJson(res, 200, session.result)
      return
    }

    sendJson(res, 400, { error: 'Action must be ask or grade.' })
  } catch (error) {
    sendJson(res, 502, { error: errorText(error) })
  }
}

export function explainPlugin(): Plugin {
  let config: ExplainConfig = { apiKey: '', model: 'gemini-2.5-flash' }

  const attach = (middlewares: Connect.Server) => {
    middlewares.use('/api/explain', (req, res) => {
      void handleExplain(req, res, config)
    })
    middlewares.use('/api/socratic', (req, res) => {
      void handleSocratic(req, res, config)
    })
    middlewares.use('/api/live-token', (req, res) => {
      void handleLiveToken(req, res, config.apiKey)
    })
  }

  return {
    name: 'anatomy-explain',
    configResolved(resolved) {
      const env = loadEnv(resolved.mode, resolved.root, '')
      config = {
        apiKey: env.GEMINI_API_KEY || process.env.GEMINI_API_KEY || '',
        model: env.GEMINI_MODEL || process.env.GEMINI_MODEL || 'gemini-2.5-flash',
      }
    },
    configureServer(server) {
      attach(server.middlewares)
    },
    configurePreviewServer(server) {
      attach(server.middlewares)
    },
  }
}
