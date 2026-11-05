/** Deepgram Voice Agent. See https://developers.deepgram.com/docs/voice-agent */
export const AGENT_URL = 'wss://agent.deepgram.com/v1/agent/converse'

/** Flux detects the end of a turn, so the bench acts as soon as the student stops talking. */
export const LISTEN_MODEL = 'flux-general-en'
export const THINK_MODEL = 'gpt-4o-mini'
export const SPEAK_MODEL = 'aura-2-thalia-en'

export const INPUT_SAMPLE_RATE = 16000
export const OUTPUT_SAMPLE_RATE = 24000

export type JsonSchema = {
  type: 'object' | 'string' | 'number' | 'boolean'
  description?: string
  enum?: string[]
  properties?: Record<string, JsonSchema>
  required?: string[]
}

export type AgentFunction = {
  name: string
  description: string
  parameters: JsonSchema
}

export type AgentSettings = {
  type: 'Settings'
  audio: {
    input: { encoding: 'linear16'; sample_rate: number }
    output: { encoding: 'linear16'; sample_rate: number; container: 'none' }
  }
  agent: {
    listen: { provider: { type: 'deepgram'; model: string; version: 'v2' } }
    think: { provider: { type: 'open_ai'; model: string }; prompt: string; functions: AgentFunction[] }
    speak: { provider: { type: 'deepgram'; model: string } }
  }
}

/** The first message on the socket. Functions without an endpoint run in the browser. */
export function agentSettings(prompt: string, functions: AgentFunction[]): AgentSettings {
  return {
    type: 'Settings',
    audio: {
      input: { encoding: 'linear16', sample_rate: INPUT_SAMPLE_RATE },
      output: { encoding: 'linear16', sample_rate: OUTPUT_SAMPLE_RATE, container: 'none' },
    },
    agent: {
      listen: { provider: { type: 'deepgram', model: LISTEN_MODEL, version: 'v2' } },
      think: { provider: { type: 'open_ai', model: THINK_MODEL }, prompt, functions },
      speak: { provider: { type: 'deepgram', model: SPEAK_MODEL } },
    },
  }
}
