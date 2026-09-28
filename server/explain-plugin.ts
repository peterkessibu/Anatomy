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

function sendJson(res: ServerResponse, status: number, payload: { error: string }) {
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
  if (!config.apiKey) {
    sendJson(res, 503, {
      error: 'GEMINI_API_KEY is not set. Add it to .env.local and restart the dev server.',
    })
    return
  }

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
