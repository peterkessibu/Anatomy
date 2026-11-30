import { getKeys } from './byoKeys.ts'
import { pcm16Chunker } from './pcm.ts'
import { AGENT_URL, agentSettings, type AgentFunction } from './voiceModel.ts'

export type VoiceSpeaker = 'you' | 'tutor'

export type AgentToolCall = {
  id: string
  name: string
  args: Record<string, unknown>
}

export type AgentToolResult = {
  id: string
  name: string
  response: Record<string, unknown>
}

export type AgentSessionOptions = {
  prompt: string
  functions: AgentFunction[]
  onCaption: (speaker: VoiceSpeaker, text: string) => void
  onAudio: (pcm: Int16Array) => void
  /** The student started talking over the tutor. */
  onInterrupted: () => void
  onTool: (calls: AgentToolCall[]) => Promise<AgentToolResult[]>
  onError: (message: string) => void
  onClose: () => void
}

export type AgentSession = {
  /** True when the server's key opened it, so its time counts against the free minutes. */
  metered: boolean
  sendAudio: (pcm: Int16Array) => void
  sendText: (text: string) => void
  /**
   * Makes Mambo say a line without the student asking, such as an offer to explain a part.
   * Returns false, and sends nothing, while either side is talking.
   */
  offer: (text: string) => boolean
  close: () => void
}

type AgentMessage = {
  type?: string
  role?: string
  content?: string
  description?: string
  functions?: { id?: string; name?: string; arguments?: string; client_side?: boolean }[]
}

/** The agent closes a socket that goes quiet. Text-only turns send no audio. */
const KEEP_ALIVE_MS = 5000

/** Without Convex (local-only mode), the Vite dev server mints the token. */
async function devServerToken(): Promise<string> {
  const response = await fetch('/api/voice-token', { method: 'POST' })
  const body = (await response.json().catch(() => ({}))) as { token?: string; error?: string }
  if (!response.ok || !body.token) throw new Error(body.error || 'Voice is unavailable.')
  return body.token
}

let voiceTokenSource: () => Promise<string> = devServerToken

/** main.tsx points this at the Convex action when the app runs with Convex. */
export function setVoiceTokenSource(source: () => Promise<string>) {
  voiceTokenSource = source
}

export function requestVoiceToken(): Promise<string> {
  return voiceTokenSource()
}

export function parseArgs(raw: unknown): Record<string, unknown> {
  if (typeof raw !== 'string' || !raw.trim()) return {}
  try {
    const value: unknown = JSON.parse(raw)
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

/** Client-side calls from a FunctionCallRequest. The agent runs the others itself. */
export function clientCalls(message: AgentMessage): AgentToolCall[] {
  return (message.functions ?? [])
    .filter((call) => call.client_side !== false && call.id && call.name)
    .map((call) => ({ id: call.id!, name: call.name!, args: parseArgs(call.arguments) }))
}

/**
 * How the socket authenticates. The user's own Deepgram key goes straight from the
 * browser to Deepgram (the `token` scheme) and never touches our server; that time is
 * not metered. Otherwise a short-lived token from the server opens it (`bearer`).
 */
export async function voiceCredential(): Promise<{ protocols: [string, string]; metered: boolean }> {
  const own = getKeys().deepgram
  if (own) return { protocols: ['token', own], metered: false }
  return { protocols: ['bearer', await requestVoiceToken()], metered: true }
}

export async function openAgentSession(options: AgentSessionOptions): Promise<AgentSession> {
  const { protocols, metered } = await voiceCredential()
  const socket = new WebSocket(AGENT_URL, protocols)
  const failure = (reason: string) =>
    metered ? reason || 'Voice could not connect.' : 'Voice could not connect. Deepgram may have rejected your key; check it in API keys.'
  socket.binaryType = 'arraybuffer'
  const toPcm = pcm16Chunker()
  const cancelled = new Set<string>()
  let ready = false
  let lastSent = Date.now()
  // The agent refuses an injected message while anyone is talking, so offers wait for quiet.
  let agentTalking = false
  let userTalkingUntil = 0

  const send = (payload: unknown) => {
    if (socket.readyState !== WebSocket.OPEN) return
    socket.send(typeof payload === 'string' || payload instanceof ArrayBuffer ? payload : JSON.stringify(payload))
    lastSent = Date.now()
  }

  const keepAlive = window.setInterval(() => {
    if (Date.now() - lastSent >= KEEP_ALIVE_MS) send({ type: 'KeepAlive' })
  }, KEEP_ALIVE_MS)

  const runTools = (calls: AgentToolCall[]) => {
    void options.onTool(calls).then((results) => {
      for (const result of results) {
        if (cancelled.delete(result.id)) continue
        send({ type: 'FunctionCallResponse', id: result.id, name: result.name, content: JSON.stringify(result.response) })
      }
    })
  }

  await new Promise<void>((resolve, reject) => {
    socket.onopen = () => send(agentSettings(options.prompt, options.functions))
    socket.onerror = () => {
      if (!ready) reject(new Error(failure('')))
    }
    socket.onclose = (event) => {
      window.clearInterval(keepAlive)
      if (!ready) reject(new Error(failure(event.reason)))
      else options.onClose()
    }
    socket.onmessage = (event: MessageEvent<ArrayBuffer | string>) => {
      if (event.data instanceof ArrayBuffer) {
        const pcm = toPcm(event.data)
        if (pcm.length) options.onAudio(pcm)
        return
      }
      let message: AgentMessage
      try {
        message = JSON.parse(event.data) as AgentMessage
      } catch {
        return
      }
      if (message.type === 'SettingsApplied') {
        ready = true
        resolve()
      } else if (message.type === 'ConversationText' && message.content) {
        if (message.role === 'user') userTalkingUntil = 0
        options.onCaption(message.role === 'user' ? 'you' : 'tutor', message.content.trim())
      } else if (message.type === 'UserStartedSpeaking') {
        agentTalking = false
        userTalkingUntil = Date.now() + 6000
        options.onInterrupted()
      } else if (message.type === 'AgentStartedSpeaking' || message.type === 'AgentThinking') {
        agentTalking = true
      } else if (message.type === 'AgentAudioDone' || message.type === 'InjectionRefused') {
        agentTalking = false
      } else if (message.type === 'FunctionCallRequest') {
        const calls = clientCalls(message)
        if (calls.length) runTools(calls)
      } else if (message.type === 'FunctionCallCancelled') {
        for (const call of message.functions ?? []) if (call.id) cancelled.add(call.id)
      } else if (message.type === 'Error') {
        const text = message.description || 'Voice stopped.'
        if (!ready) reject(new Error(text))
        else options.onError(text)
      }
    }
  })

  return {
    metered,
    sendAudio(pcm: Int16Array) {
      if (!pcm.length) return
      send(pcm.buffer.slice(pcm.byteOffset, pcm.byteOffset + pcm.byteLength) as ArrayBuffer)
    },
    sendText(text: string) {
      const trimmed = text.trim()
      if (!trimmed) return
      options.onCaption('you', trimmed)
      send({ type: 'InjectUserMessage', content: trimmed })
    },
    offer(text: string) {
      const trimmed = text.trim()
      if (!trimmed || !ready || socket.readyState !== WebSocket.OPEN) return false
      if (agentTalking || Date.now() < userTalkingUntil) return false
      agentTalking = true
      send({ type: 'InjectAgentMessage', message: trimmed })
      return true
    },
    close() {
      window.clearInterval(keepAlive)
      socket.onclose = null
      socket.close()
    },
  }
}
