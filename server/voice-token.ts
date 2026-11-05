import type { IncomingMessage, ServerResponse } from 'node:http'

export const GRANT_URL = 'https://api.deepgram.com/v1/auth/grant'

/** Long enough to open the socket. An open socket outlives the token. */
const TOKEN_TTL_SECONDS = 30

export type VoiceGrant = {
  access_token?: string
  expires_in?: number
}

export type VoiceTokenBody = {
  token: string
  expiresIn: number
}

type JsonResponse = Pick<ServerResponse, 'statusCode' | 'setHeader' | 'end'>

function sendJson(res: JsonResponse, status: number, payload: unknown) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(payload))
}

export async function grantVoiceToken(apiKey: string): Promise<VoiceGrant> {
  const response = await fetch(GRANT_URL, {
    method: 'POST',
    headers: { Authorization: `Token ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ ttl_seconds: TOKEN_TTL_SECONDS }),
  })
  const body = (await response.json().catch(() => ({}))) as VoiceGrant & { err_msg?: string; message?: string }
  if (response.status === 401) {
    throw new Error('Deepgram rejected DEEPGRAM_API_KEY. Check the key in .env.local and restart the dev server.')
  }
  if (response.status === 403) {
    // The key is valid but its role cannot mint temporary tokens.
    throw new Error(
      'This Deepgram key cannot create voice tokens. Create a key with the Member role or higher, put it in DEEPGRAM_API_KEY, and restart the dev server.',
    )
  }
  if (!response.ok) throw new Error(body.err_msg || body.message || `Deepgram returned ${response.status}.`)
  return body
}

export async function handleVoiceToken(
  req: Pick<IncomingMessage, 'method'>,
  res: JsonResponse,
  apiKey: string,
  grant: (key: string) => Promise<VoiceGrant> = grantVoiceToken,
) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Use POST.' })
    return
  }
  if (!apiKey) {
    sendJson(res, 503, {
      error: 'DEEPGRAM_API_KEY is not set. Add it to .env.local and restart the dev server.',
    })
    return
  }
  try {
    const granted = await grant(apiKey)
    const token = granted.access_token?.trim()
    if (!token) {
      sendJson(res, 502, { error: 'Deepgram did not return a voice token.' })
      return
    }
    const body: VoiceTokenBody = { token, expiresIn: granted.expires_in ?? TOKEN_TTL_SECONDS }
    sendJson(res, 200, body)
  } catch (error) {
    const message = error instanceof Error ? error.message.slice(0, 300) : 'Voice token request failed.'
    sendJson(res, 502, { error: message })
  }
}
