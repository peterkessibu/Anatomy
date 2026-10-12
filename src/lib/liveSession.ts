import { GoogleGenAI, Modality, type FunctionCall, type LiveConnectConfig, type LiveServerMessage, type Session } from '@google/genai'
import { LIVE_API_VERSION, LIVE_MODEL } from './liveModel.ts'
import { pcm16ToBase64 } from './pcm.ts'

export type VoiceSpeaker = 'you' | 'gemini'

export type LiveToolResult = {
  id?: string
  name: string
  response: Record<string, unknown>
}

export type LiveSessionOptions = {
  systemInstruction: string
  tools?: LiveConnectConfig['tools']
  onCaption: (speaker: VoiceSpeaker, text: string) => void
  onAudio: (base64Pcm: string) => void
  onInterrupted: () => void
  onTool?: (calls: FunctionCall[]) => Promise<LiveToolResult[]>
}

export type LiveSession = {
  beginSpeech: () => void
  sendAudio: (pcm: Int16Array) => void
  endSpeech: () => void
  sendText: (text: string) => void
  close: () => void
}

type TokenResponse = {
  token?: string
  model?: string
  apiVersion?: string
  error?: string
}

export async function requestLiveToken(): Promise<{ token: string; model: string; apiVersion: string }> {
  const response = await fetch('/api/live-token', { method: 'POST' })
  const body = (await response.json()) as TokenResponse
  if (!response.ok || !body.token || !body.model) {
    throw new Error(body.error || 'Voice is unavailable.')
  }
  return { token: body.token, model: body.model, apiVersion: body.apiVersion || LIVE_API_VERSION }
}

export async function openLiveSession(options: LiveSessionOptions): Promise<LiveSession> {
  const issued = await requestLiveToken()
  const ai = new GoogleGenAI({
    apiKey: issued.token,
    httpOptions: { apiVersion: issued.apiVersion || LIVE_API_VERSION },
  })
  let you = ''
  let gemini = ''
  let session: Session | null = null

  const opened = await ai.live.connect({
    model: issued.model || LIVE_MODEL,
    config: {
      responseModalities: [Modality.AUDIO],
      inputAudioTranscription: {},
      outputAudioTranscription: {},
      realtimeInputConfig: { automaticActivityDetection: { disabled: true } },
      systemInstruction: options.systemInstruction,
      tools: options.tools,
    },
    callbacks: {
      onopen: () => undefined,
      onerror: (error: ErrorEvent) => {
        console.error('Live session error', error.message)
      },
      onclose: () => undefined,
      onmessage: (message: LiveServerMessage) => {
        const content = message.serverContent
        if (content?.interrupted) options.onInterrupted()
        const heard = content?.inputTranscription?.text
        if (heard) {
          you = content?.inputTranscription?.finished ? heard : `${you}${heard}`
          options.onCaption('you', you.trim())
          if (content?.inputTranscription?.finished) you = ''
        }
        const spoken = content?.outputTranscription?.text
        if (spoken) {
          gemini = content?.outputTranscription?.finished ? spoken : `${gemini}${spoken}`
          options.onCaption('gemini', gemini.trim())
          if (content?.outputTranscription?.finished) gemini = ''
        }
        for (const part of content?.modelTurn?.parts ?? []) {
          const audio = part.inlineData?.data
          if (typeof audio === 'string' && audio) options.onAudio(audio)
        }
        const calls = message.toolCall?.functionCalls
        if (calls?.length && session) {
          const pending = session
          void Promise.resolve(options.onTool?.(calls) ?? calls.map((call) => ({
            id: call.id,
            name: call.name ?? 'unknown',
            response: { error: 'That action is not available yet.' },
          }))).then((results) => {
            pending.sendToolResponse({
              functionResponses: results.map((result) => ({
                id: result.id,
                name: result.name,
                response: result.response,
              })),
            })
          })
        }
      },
    },
  })
  session = opened

  return {
    beginSpeech() {
      session?.sendRealtimeInput({ activityStart: {} })
    },
    sendAudio(pcm: Int16Array) {
      if (!pcm.length) return
      session?.sendRealtimeInput({
        audio: { data: pcm16ToBase64(pcm), mimeType: 'audio/pcm;rate=16000' },
      })
    },
    endSpeech() {
      session?.sendRealtimeInput({ activityEnd: {} })
    },
    sendText(text: string) {
      const trimmed = text.trim()
      if (!trimmed) return
      options.onCaption('you', trimmed)
      session?.sendClientContent({ turns: [{ role: 'user', parts: [{ text: trimmed }] }], turnComplete: true })
    },
    close() {
      session?.close()
      session = null
    },
  }
}
