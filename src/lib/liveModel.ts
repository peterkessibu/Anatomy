/** Native-audio Live model. See https://ai.google.dev/gemini-api/docs/live-api */
export const LIVE_MODEL = 'gemini-3.8-live'

/** Ephemeral tokens and the Live WebSocket both use this version. */
export const LIVE_API_VERSION = 'v1beta'

export const INPUT_SAMPLE_RATE = 16000
export const OUTPUT_SAMPLE_RATE = 24000

const SESSION_MS = 30 * 60 * 1000
const NEW_SESSION_MS = 60 * 1000

export type LiveTokenConfig = {
  uses: number
  expireTime: string
  newSessionExpireTime: string
  liveConnectConstraints: {
    model: string
    config: {
      responseModalities: ['AUDIO']
      sessionResumption: Record<string, never>
    }
  }
  lockAdditionalFields: string[]
}

/** Constraints locked into a one-use ephemeral token. The API key is not part of this object. */
export function liveTokenConfig(now = Date.now()): LiveTokenConfig {
  return {
    uses: 1,
    expireTime: new Date(now + SESSION_MS).toISOString(),
    newSessionExpireTime: new Date(now + NEW_SESSION_MS).toISOString(),
    liveConnectConstraints: {
      model: LIVE_MODEL,
      config: {
        responseModalities: ['AUDIO'],
        sessionResumption: {},
      },
    },
    lockAdditionalFields: [],
  }
}
