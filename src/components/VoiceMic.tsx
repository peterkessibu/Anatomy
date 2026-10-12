import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from 'react'
import type { FunctionCall, LiveConnectConfig } from '@google/genai'
import { bridge } from '../lib/bridge.ts'
import { downsample, floatToPcm16 } from '../lib/pcm.ts'
import { createPcmPlayer, type PcmPlayer } from '../lib/pcmPlayer.ts'
import { openLiveSession, type LiveSession, type LiveToolResult, type VoiceSpeaker } from '../lib/liveSession.ts'

type VoiceMicProps = {
  systemInstruction: string
  tools: LiveConnectConfig['tools']
  onTool: (calls: FunctionCall[]) => Promise<LiveToolResult[]>
  onCommand: (text: string) => string | null
}

type MicState = 'idle' | 'connecting' | 'listening'

function micMessage(error: unknown): string {
  const name = error instanceof DOMException ? error.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'Microphone blocked. Type a command instead.'
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'No microphone found. Type a command instead.'
  if (error instanceof Error && error.message) return error.message
  return 'Voice is unavailable. Type a command instead.'
}

export function VoiceMic({ systemInstruction, tools, onTool, onCommand }: VoiceMicProps) {
  const [state, setState] = useState<MicState>('idle')
  const [textMode, setTextMode] = useState(false)
  const [draft, setDraft] = useState('')
  const [lines, setLines] = useState<{ speaker: VoiceSpeaker; text: string }[]>([])
  const sessionRef = useRef<Promise<LiveSession> | null>(null)
  const toolRef = useRef(onTool)
  const commandRef = useRef(onCommand)
  const instructionRef = useRef(systemInstruction)
  const toolsRef = useRef(tools)
  toolRef.current = onTool
  commandRef.current = onCommand
  instructionRef.current = systemInstruction
  toolsRef.current = tools
  const playerRef = useRef<PcmPlayer | null>(null)
  const holdingRef = useRef(false)
  const pressedAt = useRef(0)
  const owner = useRef<'button' | 'gesture' | null>(null)
  const beginRef = useRef<(from: 'button' | 'gesture') => void>(() => undefined)
  const endRef = useRef<(from: 'button' | 'gesture') => void>(() => undefined)
  const streamRef = useRef<MediaStream | null>(null)
  const audioRef = useRef<AudioContext | null>(null)

  const remember = (speaker: VoiceSpeaker, text: string) => {
    if (!text) return
    setLines((current) => {
      const next = [...current.filter((line) => line.speaker !== speaker), { speaker, text }]
      return next.sort((left, right) => (left.speaker === right.speaker ? 0 : left.speaker === 'you' ? -1 : 1))
    })
  }

  const ensureSession = () => {
    if (!sessionRef.current) {
      setState('connecting')
      playerRef.current ??= createPcmPlayer()
      sessionRef.current = openLiveSession({
        systemInstruction: instructionRef.current,
        tools: toolsRef.current,
        onTool: async (calls) => {
          const results = await toolRef.current(calls)
          for (const result of results) {
            const speech = result.response.speech
            if (typeof speech === 'string') remember('gemini', speech)
          }
          return results
        },
        onCaption: remember,
        onAudio: (pcm) => playerRef.current?.enqueue(pcm),
        onInterrupted: () => playerRef.current?.stop(),
      }).then((session) => {
        setState((current) => (current === 'listening' ? current : 'idle'))
        return session
      }).catch((error: unknown) => {
        sessionRef.current = null
        setState('idle')
        setTextMode(true)
        remember('gemini', micMessage(error))
        throw error
      })
    }
    return sessionRef.current
  }

  const releaseMic = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    void audioRef.current?.close()
    audioRef.current = null
  }

  const openMic = () => {
    void (async () => {
      try {
        const session = await ensureSession()
        if (!holdingRef.current) return
        if (!navigator.mediaDevices?.getUserMedia) {
          setTextMode(true)
          remember('gemini', 'No microphone found. Type a command instead.')
          return
        }
        const stream = await Promise.race([
          navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 },
            video: false,
          }),
          new Promise<MediaStream>((_, reject) => {
            window.setTimeout(() => reject(new DOMException('No microphone found.', 'NotFoundError')), 2500)
          }),
        ])
        if (!holdingRef.current) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }
        streamRef.current = stream
        const context = new AudioContext()
        audioRef.current = context
        const source = context.createMediaStreamSource(stream)
        const processor = context.createScriptProcessor(2048, 1, 1)
        const silent = context.createGain()
        silent.gain.value = 0
        processor.onaudioprocess = (audioEvent) => {
          if (!holdingRef.current) return
          const input = audioEvent.inputBuffer.getChannelData(0)
          session.sendAudio(floatToPcm16(downsample(input, context.sampleRate)))
        }
        source.connect(processor)
        processor.connect(silent)
        silent.connect(context.destination)
        session.beginSpeech()
        setState('listening')
      } catch (error) {
        owner.current = null
        holdingRef.current = false
        releaseMic()
        setState('idle')
        setTextMode(true)
        remember('gemini', micMessage(error))
      }
    })()
  }

  const begin = (from: 'button' | 'gesture') => {
    if (owner.current) return
    owner.current = from
    holdingRef.current = true
    pressedAt.current = performance.now()
    openMic()
  }

  const end = (from: 'button' | 'gesture') => {
    if (owner.current !== from) return
    const brief = from === 'button' && performance.now() - pressedAt.current < 350
    owner.current = null
    holdingRef.current = false
    releaseMic()
    setState('idle')
    if (brief) setTextMode(true)
    void sessionRef.current?.then((session) => session.endSpeech()).catch(() => undefined)
  }
  beginRef.current = begin
  endRef.current = end

  const stop = () => end('button')

  const start = (event: PointerEvent<HTMLButtonElement>) => {
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      /* A synthetic event cannot capture the pointer. */
    }
    begin('button')
  }

  const submitText = (event: FormEvent) => {
    event.preventDefault()
    const text = draft.trim()
    if (!text) return
    setDraft('')
    remember('you', text)
    void ensureSession()
      .then((session) => session.sendText(text))
      .catch((error: unknown) => {
        const speech = commandRef.current(text)
        remember('gemini', speech ?? micMessage(error))
      })
  }

  useEffect(() => {
    bridge.listen = (active) => {
      if (active) beginRef.current('gesture')
      else endRef.current('gesture')
    }
    return () => {
      holdingRef.current = false
      owner.current = null
      bridge.listen = null
      releaseMic()
      void sessionRef.current?.then((session) => session.close()).catch(() => undefined)
      playerRef.current?.close()
    }
  }, [])

  return (
    <>
      <button
        type="button"
        className="mic-button"
        data-state={state}
        aria-pressed={state === 'listening'}
        aria-label={state === 'listening' ? 'Release to send' : 'Hold to talk'}
        onPointerDown={start}
        onPointerUp={stop}
        onPointerCancel={stop}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <rect x="6" y="1.5" width="4" height="8" rx="2" />
          <path d="M3.5 7.5a4.5 4.5 0 0 0 9 0M8 12v2.2" />
        </svg>
      </button>
      {textMode ? (
        <form className="voice-text" onSubmit={submitText}>
          <input
            value={draft}
            aria-label="Type a voice command"
            placeholder="Type a command"
            onChange={(event) => setDraft(event.target.value)}
          />
        </form>
      ) : null}
      {lines.length ? (
        <div className="voice-captions">
          {lines.map((line) => (
            <p key={line.speaker} className={line.speaker === 'you' ? 'voice-caption you' : 'voice-caption'} role="status">
              {line.speaker === 'you' ? 'You' : 'Gemini'}: {line.text}
            </p>
          ))}
        </div>
      ) : null}
    </>
  )
}
