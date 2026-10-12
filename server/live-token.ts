import { GoogleGenAI, type AuthToken, type CreateAuthTokenConfig } from '@google/genai'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { LIVE_API_VERSION, LIVE_MODEL, liveTokenConfig } from '../src/lib/liveModel.ts'

export type LiveTokenBody = {
  token: string
  model: string
  apiVersion: string
}

type JsonResponse = Pick<ServerResponse, 'statusCode' | 'setHeader' | 'end'>

function sendJson(res: JsonResponse, status: number, payload: unknown) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(payload))
}

export async function mintLiveToken(apiKey: string): Promise<AuthToken> {
  const ai = new GoogleGenAI({ apiKey, httpOptions: { apiVersion: LIVE_API_VERSION } })
  return ai.authTokens.create({ config: liveTokenConfig() as CreateAuthTokenConfig })
}

export async function handleLiveToken(
  req: Pick<IncomingMessage, 'method'>,
  res: JsonResponse,
  apiKey: string,
  mint: (key: string) => Promise<AuthToken> = mintLiveToken,
) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Use POST.' })
    return
  }
  if (!apiKey) {
    sendJson(res, 503, {
      error: 'GEMINI_API_KEY is not set. Add it to .env.local and restart the dev server.',
    })
    return
  }
  try {
    const created = await mint(apiKey)
    const token = created.name?.trim()
    if (!token) {
      sendJson(res, 502, { error: 'Gemini did not return a live token.' })
      return
    }
    const body: LiveTokenBody = { token, model: LIVE_MODEL, apiVersion: LIVE_API_VERSION }
    sendJson(res, 200, body)
  } catch (error) {
    const message = error instanceof Error ? error.message.slice(0, 300) : 'Live token request failed.'
    sendJson(res, 502, { error: message })
  }
}
