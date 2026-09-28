import { GoogleGenAI } from '@google/genai'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { loadEnv, type Connect, type Plugin } from 'vite'

type ExplainConfig = {
  apiKey: string
  model: string
}

const SYSTEM = `You are an anatomy tutor for first-year medical students.
Explain the requested structure in a calm educational tone.
Ground the answer on the catalog name and catalog note. You may add standard textbook anatomy only when it is consistent with that note.
Do not invent patient history, measurements, or citations. Do not diagnose.
If the student notes conflict with the catalog note, follow the catalog and mention the conflict briefly.
Use exactly these section labels, each followed by a short paragraph:
Location
Function
Clinical relevance
Neighboring structures`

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

type CatalogBrief = { name: string; note: string }

function readStructures(value: unknown): CatalogBrief[] {
  if (!Array.isArray(value)) return []
  const briefs: CatalogBrief[] = []
  for (const entry of value.slice(0, 16)) {
    if (!entry || typeof entry !== 'object') continue
    const record = entry as Record<string, unknown>
    const name = clip(record.name, 160)
    if (!name) continue
    briefs.push({ name, note: clip(record.note, 400) })
  }
  return briefs
}

function formatStructures(structures: CatalogBrief[]): string {
  if (!structures.length) return '(none)'
  return structures.map((item) => `- ${item.name}: ${item.note || '(no note)'}`).join('\n')
}

function parseModelJson(text: string): unknown {
  const trimmed = text.trim()
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/)
  const source = fenced?.[1]?.trim() ?? trimmed
  const start = source.indexOf('{')
  const end = source.lastIndexOf('}')
  if (start < 0 || end <= start) throw new Error('Gemini did not return JSON.')
  return JSON.parse(source.slice(start, end + 1)) as unknown
}

function requireKey(res: ServerResponse, config: ExplainConfig): boolean {
  if (config.apiKey) return true
  sendJson(res, 503, {
    error: 'GEMINI_API_KEY is not set. Add it to .env.local and restart the dev server.',
  })
  return false
}

async function generateJson(config: ExplainConfig, system: string, prompt: string): Promise<unknown> {
  const ai = new GoogleGenAI({ apiKey: config.apiKey })
  const response = await ai.models.generateContent({
    model: config.model,
    contents: prompt,
    config: {
      systemInstruction: system,
      temperature: 0.4,
      maxOutputTokens: 500,
      responseMimeType: 'application/json',
    },
  })
  return parseModelJson(response.text ?? '')
}

const SOCRATIC_ASK = `You are an anatomy tutor for first-year medical students.
Write exactly one free-text question the student can answer in a sentence or two.
Use only the supplied catalog structures for the named pack. Do not mention structures that are not listed.
Do not give the answer in the question.
Return a JSON object with a single string field named question.`

const SOCRATIC_GRADE = `You grade a medical student's short anatomy answer.
The verdict must be exactly one of: correct, partial, incorrect.
correct means the answer covers the main idea grounded in the catalog notes.
partial means some of the idea is right but a key point is missing or muddled.
incorrect means the answer is wrong or off-topic.
The rationale is one or two educational sentences. Do not invent measurements, citations, or a diagnosis.
Return a JSON object with string fields verdict and rationale.`

async function handleSocraticAsk(req: IncomingMessage, res: ServerResponse, config: ExplainConfig) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Use POST /api/socratic/ask.' })
    return
  }
  if (!requireKey(res, config)) return

  let pack = ''
  let structures: CatalogBrief[] = []
  try {
    const parsed: unknown = JSON.parse(await readBody(req))
    if (!parsed || typeof parsed !== 'object') throw new Error('Expected a JSON object.')
    const body = parsed as Record<string, unknown>
    pack = clip(body.pack, 80)
    structures = readStructures(body.structures)
  } catch (error) {
    sendJson(res, 400, { error: errorText(error) || 'Invalid JSON body.' })
    return
  }
  if (!structures.length) {
    sendJson(res, 400, { error: 'At least one catalog structure is required.' })
    return
  }

  try {
    const payload = await generateJson(
      config,
      SOCRATIC_ASK,
      [`Pack: ${pack || 'Full body'}`, 'Structures:', formatStructures(structures), '', 'Return the question JSON now.'].join(
        '\n',
      ),
    )
    const question =
      payload && typeof payload === 'object' && 'question' in payload && typeof payload.question === 'string'
        ? payload.question.trim().slice(0, 600)
        : ''
    if (!question) {
      sendJson(res, 502, { error: 'Gemini did not return a question.' })
      return
    }
    sendJson(res, 200, { question })
  } catch (error) {
    sendJson(res, 502, { error: errorText(error) })
  }
}

async function handleSocraticGrade(req: IncomingMessage, res: ServerResponse, config: ExplainConfig) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Use POST /api/socratic/grade.' })
    return
  }
  if (!requireKey(res, config)) return

  let question = ''
  let answer = ''
  let structures: CatalogBrief[] = []
  try {
    const parsed: unknown = JSON.parse(await readBody(req))
    if (!parsed || typeof parsed !== 'object') throw new Error('Expected a JSON object.')
    const body = parsed as Record<string, unknown>
    question = clip(body.question, 800)
    answer = clip(body.answer, 2000)
    structures = readStructures(body.structures)
  } catch (error) {
    sendJson(res, 400, { error: errorText(error) || 'Invalid JSON body.' })
    return
  }
  if (!question || !answer) {
    sendJson(res, 400, { error: 'A question and an answer are required.' })
    return
  }

  try {
    const payload = await generateJson(
      config,
      SOCRATIC_GRADE,
      [
        `Question: ${question}`,
        `Student answer: ${answer}`,
        'Catalog:',
        formatStructures(structures),
        '',
        'Return the grade JSON now.',
      ].join('\n'),
    )
    const verdict =
      payload && typeof payload === 'object' && 'verdict' in payload && typeof payload.verdict === 'string'
        ? payload.verdict.trim().toLowerCase()
        : ''
    const rationale =
      payload && typeof payload === 'object' && 'rationale' in payload && typeof payload.rationale === 'string'
        ? payload.rationale.trim().slice(0, 800)
        : ''
    if (verdict !== 'correct' && verdict !== 'partial' && verdict !== 'incorrect') {
      sendJson(res, 502, { error: 'Gemini returned an unexpected grade.' })
      return
    }
    sendJson(res, 200, { verdict, rationale })
  } catch (error) {
    sendJson(res, 502, { error: errorText(error) })
  }
}

function errorText(error: unknown): string {
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
    return error.message.slice(0, 400)
  }
  return 'Gemini request failed.'
}

function buildPrompt(name: string, note: string, notes: string): string {
  return [
    `Structure: ${name}`,
    `Catalog note: ${note || '(none provided)'}`,
    `Student notes: ${notes || '(none)'}`,
    '',
    'Write the four sections now. Keep each section to a few sentences.',
  ].join('\n')
}

async function handleExplain(req: IncomingMessage, res: ServerResponse, config: ExplainConfig) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Use POST /api/explain.' })
    return
  }
  if (!requireKey(res, config)) return

  let name = ''
  let note = ''
  let notes = ''
  try {
    const parsed: unknown = JSON.parse(await readBody(req))
    if (!parsed || typeof parsed !== 'object') throw new Error('Expected a JSON object.')
    const body = parsed as Record<string, unknown>
    name = clip(body.name, 160)
    note = clip(body.note, 1200)
    notes = clip(body.notes, 2000)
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
      contents: buildPrompt(name, note, notes),
      config: {
        systemInstruction: SYSTEM,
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

export function explainPlugin(): Plugin {
  let config: ExplainConfig = { apiKey: '', model: 'gemini-2.5-flash' }

  const attach = (middlewares: Connect.Server) => {
    middlewares.use('/api/explain', (req, res) => {
      void handleExplain(req, res, config)
    })
    middlewares.use('/api/socratic/ask', (req, res) => {
      void handleSocraticAsk(req, res, config)
    })
    middlewares.use('/api/socratic/grade', (req, res) => {
      void handleSocraticGrade(req, res, config)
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
