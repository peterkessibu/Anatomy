import { useEffect, useRef, useState, type FormEvent } from 'react'
import { bridge } from '../lib/bridge.ts'
import { downsample, floatToPcm16 } from '../lib/pcm.ts'
import { createPcmPlayer, type PcmPlayer } from '../lib/pcmPlayer.ts'
import {
  openAgentSession,
  type AgentSession,
  type AgentToolCall,
  type AgentToolResult,
  type VoiceSpeaker,
} from '../lib/agentSession.ts'
import type { AgentFunction } from '../lib/voiceModel.ts'
import { setKeysDialogOpen, useByoKeys } from '../lib/byoKeys.ts'
import { formatRemaining, voiceMeter, VoiceQuotaError } from '../lib/voiceMeter.ts'

type VoiceMicProps = {
  /** Voice turned on (true) or off (false). */
  onListening?: (listening: boolean) => void
  prompt: string
  functions: AgentFunction[]
  onTool: (calls: AgentToolCall[]) => Promise<AgentToolResult[]>
  onCommand: (text: string) => string | null
}

type MicState = 'idle' | 'connecting' | 'listening'

/** A typed-only session closes after this long without a new turn. */
const TEXT_IDLE_MS = 60_000
/** How often a server-key session reports its talk time. Convex caps each beat at 20 s. */
const BEAT_MS = 15_000

const CAPTIONS_KEY = 'anatomy.voiceCaptions'

function readCaptionsPref(): boolean {
  try {
    return window.localStorage.getItem(CAPTIONS_KEY) !== 'off'
  } catch {
    return true
  }
}

function saveCaptionsPref(on: boolean) {
  try {
    window.localStorage.setItem(CAPTIONS_KEY, on ? 'on' : 'off')
  } catch {
    // Storage blocked; the choice lasts for this visit only.
  }
}

function micMessage(error: unknown): string {
  const name = error instanceof DOMException ? error.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'Microphone blocked. Type a command instead.'
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'No microphone found. Type a command instead.'
  if (error instanceof Error && error.message) return error.message
  return 'Voice is unavailable. Type a command instead.'
}

async function openMic(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new DOMException('No microphone found.', 'NotFoundError')
  }
  // Check for a device up front instead of racing a timer: a timer also fires while the
  // permission prompt is still open, and reported "No microphone found" for a working mic.
  const devices = await navigator.mediaDevices.enumerateDevices().catch(() => null)
  if (devices && !devices.some((device) => device.kind === 'audioinput')) {
    throw new DOMException('No microphone found.', 'NotFoundError')
  }
  return navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 },
    video: false,
  })
}

export function VoiceMic({ prompt, functions, onTool, onCommand, onListening }: VoiceMicProps) {
  const [state, setState] = useState<MicState>('idle')
  const [textMode, setTextMode] = useState(false)
  const [draft, setDraft] = useState('')
  const [lines, setLines] = useState<{ speaker: VoiceSpeaker; text: string }[]>([])
  const [showCaptions, setShowCaptions] = useState(readCaptionsPref)
  const toggleCaptions = () => {
    setShowCaptions((current) => {
      saveCaptionsPref(!current)
      return !current
    })
  }
  const sessionRef = useRef<Promise<AgentSession> | null>(null)
  const toolRef = useRef(onTool)
  const commandRef = useRef(onCommand)
  const promptRef = useRef(prompt)
  const functionsRef = useRef(functions)
  toolRef.current = onTool
  commandRef.current = onCommand
  promptRef.current = prompt
  functionsRef.current = functions
  const playerRef = useRef<PcmPlayer | null>(null)
  const micOn = useRef(false)
  const idleTimer = useRef<number | null>(null)
  const toggleRef = useRef<() => void>(() => undefined)
  const streamRef = useRef<MediaStream | null>(null)
  const audioRef = useRef<AudioContext | null>(null)
  const liveRef = useRef<AgentSession | null>(null)
  const listeningRef = useRef(onListening)
  listeningRef.current = onListening
  const keys = useByoKeys()
  const meter = voiceMeter()
  const [remaining, setRemaining] = useState<number | null>(null)
  const beatTimer = useRef<number | null>(null)
  const metering = useRef(false)

  const quotaUsed = () => {
    remember('tutor', new VoiceQuotaError().message)
    setKeysDialogOpen(true)
  }

  const stopMeter = () => {
    if (beatTimer.current !== null) window.clearInterval(beatTimer.current)
    beatTimer.current = null
    if (!metering.current) return
    metering.current = false
    void meter?.beat(true).then(setRemaining).catch(() => undefined)
  }

  /** Counts a server-key session against the free minutes, and ends it when they run out. */
  const startMeter = (session: AgentSession) => {
    if (!meter || !session.metered || metering.current) return
    metering.current = true
    beatTimer.current = window.setInterval(() => {
      void meter
        .beat()
        .then((left) => {
          setRemaining(left)
          if (left > 0) return
          stop()
          quotaUsed()
        })
        .catch(() => undefined)
    }, BEAT_MS)
  }

  const remember = (speaker: VoiceSpeaker, text: string) => {
    if (!text) return
    setLines((current) => {
      const next = [...current.filter((line) => line.speaker !== speaker), { speaker, text }]
      return next.sort((left, right) => (left.speaker === right.speaker ? 0 : left.speaker === 'you' ? -1 : 1))
    })
  }

  const releaseMic = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    void audioRef.current?.close()
    audioRef.current = null
  }

  const clearIdle = () => {
    if (idleTimer.current !== null) window.clearTimeout(idleTimer.current)
    idleTimer.current = null
  }

  const closeSession = () => {
    clearIdle()
    stopMeter()
    const pending = sessionRef.current
    sessionRef.current = null
    void pending?.then((session) => session.close()).catch(() => undefined)
  }

  const stop = () => {
    micOn.current = false
    if (liveRef.current) listeningRef.current?.(false)
    liveRef.current = null
    releaseMic()
    closeSession()
    playerRef.current?.stop()
    setState('idle')
  }

  const ensureSession = () => {
    if (!sessionRef.current) {
      playerRef.current ??= createPcmPlayer()
      const opening: Promise<AgentSession> = openAgentSession({
        prompt: promptRef.current,
        functions: functionsRef.current,
        onTool: (calls) => toolRef.current(calls),
        onCaption: remember,
        onAudio: (pcm) => playerRef.current?.enqueue(pcm),
        onInterrupted: () => playerRef.current?.stop(),
        onError: (message) => remember('tutor', message),
        onClose: () => {
          if (sessionRef.current === opening) stop()
        },
      })
      sessionRef.current = opening
      opening.then(
        (session) => {
          if (sessionRef.current === opening) startMeter(session)
        },
        () => {
          if (sessionRef.current === opening) sessionRef.current = null
        },
      )
    }
    return sessionRef.current
  }

  const start = () => {
    micOn.current = true
    clearIdle()
    setState('connecting')
    void (async () => {
      try {
        const stream = await openMic()
        streamRef.current = stream
        if (!micOn.current) {
          releaseMic()
          return
        }
        const session = await ensureSession()
        if (!micOn.current) return
        const context = new AudioContext()
        audioRef.current = context
        const source = context.createMediaStreamSource(stream)
        const processor = context.createScriptProcessor(2048, 1, 1)
        const silent = context.createGain()
        silent.gain.value = 0
        processor.onaudioprocess = (audioEvent) => {
          if (!micOn.current) return
          const input = audioEvent.inputBuffer.getChannelData(0)
          session.sendAudio(floatToPcm16(downsample(input, context.sampleRate)))
        }
        source.connect(processor)
        processor.connect(silent)
        silent.connect(context.destination)
        liveRef.current = session
        listeningRef.current?.(true)
        setState('listening')
      } catch (error) {
        if (!micOn.current) return
        stop()
        if (error instanceof VoiceQuotaError) {
          setRemaining(0)
          quotaUsed()
          return
        }
        setTextMode(true)
        remember('tutor', micMessage(error))
      }
    })()
  }

  const toggle = () => {
    if (micOn.current) stop()
    else start()
  }
  toggleRef.current = toggle

  const submitText = (event: FormEvent) => {
    event.preventDefault()
    const text = draft.trim()
    if (!text) return
    setDraft('')
    remember('you', text)
    void ensureSession()
      .then((session) => {
        session.sendText(text)
        if (micOn.current) return
        clearIdle()
        idleTimer.current = window.setTimeout(() => {
          if (!micOn.current) closeSession()
        }, TEXT_IDLE_MS)
      })
      .catch((error: unknown) => {
        const speech = commandRef.current(text)
        if (!speech && error instanceof VoiceQuotaError) {
          setRemaining(0)
          quotaUsed()
          return
        }
        remember('tutor', speech ?? micMessage(error))
      })
  }

  useEffect(() => {
    bridge.listen = (active) => {
      if (active) toggleRef.current()
    }
    bridge.voiceOffer = (text) => (micOn.current && liveRef.current ? liveRef.current.offer(text) : false)
    return () => {
      micOn.current = false
      bridge.listen = null
      bridge.voiceOffer = null
      releaseMic()
      closeSession()
      playerRef.current?.close()
    }
  }, [])

  useEffect(() => {
    void meter?.usage().then(setRemaining).catch(() => undefined)
  }, [meter])

  // A key added mid-session: end the metered session and, if the mic was on, reopen on
  // the user's key so nothing more counts against the free time.
  useEffect(() => {
    if (!keys.deepgram || !metering.current) return
    const listening = micOn.current
    stop()
    if (listening) start()
    // stop and start are recreated each render; only the key change should trigger this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keys.deepgram])

  const label = state === 'listening' ? 'Stop listening' : state === 'connecting' ? 'Connecting' : 'Start talking'
  // With the user's own Deepgram key, voice is unlimited and the free-time timer goes away.
  const quota = !keys.deepgram && meter && remaining != null ? formatRemaining(remaining) : null

  return (
    <>
      <button
        type="button"
        className="mic-button"
        data-state={state}
        aria-pressed={state !== 'idle'}
        aria-label={label}
        title={label}
        onClick={toggle}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <rect x="6" y="1.5" width="4" height="8" rx="2" />
          <path d="M3.5 7.5a4.5 4.5 0 0 0 9 0M8 12v2.2" />
        </svg>
      </button>
      {quota ? (
        <span className="voice-quota" data-empty={remaining === 0 ? true : undefined} title="Free voice time left">
          {quota}
        </span>
      ) : null}
      {lines.length || !showCaptions ? (
        <button
          type="button"
          className="captions-toggle"
          aria-pressed={showCaptions}
          aria-label={showCaptions ? 'Hide captions' : 'Show captions'}
          title={showCaptions ? 'Hide captions' : 'Show captions'}
          onClick={toggleCaptions}
        >
          CC
        </button>
      ) : null}
      {textMode && state === 'idle' ? (
        <form className="voice-text" onSubmit={submitText}>
          <input
            value={draft}
            aria-label="Type a voice command"
            placeholder="Type a command"
            onChange={(event) => setDraft(event.target.value)}
          />
        </form>
      ) : null}
      {showCaptions && lines.length ? (
        <div className="voice-captions">
          {lines.map((line) => (
            <p key={line.speaker} className={line.speaker === 'you' ? 'voice-caption you' : 'voice-caption'} role="status">
              {line.speaker === 'you' ? 'You' : 'Mambo'}: {line.text}
            </p>
          ))}
        </div>
      ) : null}
    </>
  )
}
