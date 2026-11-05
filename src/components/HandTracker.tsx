import { useEffect, useRef, useState } from 'react'
import { bridge } from '../lib/bridge.ts'
import { loadGestureCalibration, saveGestureCalibration, type GestureSettings } from '../lib/gestureSettings.ts'
import { createGestureMemory, stepGesture, type HandSample, type Landmark } from '../lib/gestures.ts'

export type CameraPhase = 'off' | 'starting' | 'live' | 'denied' | 'error'

type HandTrackerProps = {
  explode: number
  settings: GestureSettings
  onPhase: (phase: CameraPhase) => void
  onLabel: (label: string) => void
  onChip: (label: string) => void
  onAim?: (id: string | null) => void
}

type RunningLandmarker = {
  detectForVideo: (video: HTMLVideoElement, now: number) => {
    landmarks: Landmark[][]
    handedness: { categoryName?: string; score?: number }[][]
  }
  close: () => void
}

const WASM_BASE = '/mediapipe'
const MODEL_PATH = '/mediapipe/hand_landmarker.task'
const BUSY_RETRIES = 3

type PreparedTracker = {
  landmarker: RunningLandmarker
  connections: ReadonlyArray<{ start: number; end: number }>
}

let preparedTracker: Promise<PreparedTracker> | null = null

function loadHandTracker(): Promise<PreparedTracker> {
  if (!preparedTracker) {
    preparedTracker = (async () => {
      const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision')
      const vision = await FilesetResolver.forVisionTasks(WASM_BASE)
      try {
        const landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: MODEL_PATH, delegate: 'GPU' },
          runningMode: 'VIDEO',
          numHands: 2,
        })
        return { landmarker, connections: HandLandmarker.HAND_CONNECTIONS }
      } catch {
        const landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: MODEL_PATH, delegate: 'CPU' },
          runningMode: 'VIDEO',
          numHands: 2,
        })
        return { landmarker, connections: HandLandmarker.HAND_CONNECTIONS }
      }
    })().catch((error: unknown) => {
      preparedTracker = null
      throw error
    })
  }
  return preparedTracker
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

async function openCamera(isStopped: () => boolean): Promise<MediaStream> {
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    throw new DOMException('Camera needs https or localhost', 'InsecureContextError')
  }
  const preferred: MediaStreamConstraints = {
    audio: false,
    video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
  }
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await navigator.mediaDevices.getUserMedia(attempt === 0 ? preferred : { audio: false, video: true })
    } catch (error) {
      const name = error instanceof DOMException ? error.name : ''
      const retryable = name === 'OverconstrainedError' || name === 'NotReadableError' || name === 'AbortError'
      if (!retryable || attempt >= BUSY_RETRIES || isStopped()) throw error
      await wait(400 * (attempt + 1))
    }
  }
}

function cameraMessage(error: unknown): { phase: CameraPhase; hint: string; label: string } {
  const name = error instanceof DOMException ? error.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return { phase: 'denied', hint: 'Camera blocked. Use the mouse: drag to orbit, scroll to zoom, click to select.', label: 'Camera off' }
  }
  if (name === 'InsecureContextError') {
    return { phase: 'error', hint: 'Camera needs a secure page. Open http://localhost:4317 or serve over https.', label: 'Camera off' }
  }
  if (name === 'NotReadableError' || name === 'AbortError') {
    return { phase: 'error', hint: 'Camera is in use by another app or tab. Close it, then try again.', label: 'Camera busy' }
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return { phase: 'error', hint: 'No usable camera found. Mouse controls are active.', label: 'No camera' }
  }
  return { phase: 'error', hint: 'Camera failed to start. Mouse controls are active.', label: 'Mouse only' }
}

export function HandTracker({ explode, settings, onPhase, onLabel, onChip, onAim }: HandTrackerProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const explodeRef = useRef(explode)
  const settingsRef = useRef(settings)
  const aimRef = useRef(onAim)
  aimRef.current = onAim
  const calibrationRef = useRef(loadGestureCalibration())
  const [hint, setHint] = useState('Camera off')
  const [failed, setFailed] = useState(false)
  // Start looking for hands as soon as the lab mounts. 0 means the camera is off.
  const [attempt, setAttempt] = useState(1)
  // A ref, not state: the preload finishing must not restart a camera that is already on.
  const trackerReady = useRef(false)

  useEffect(() => {
    let cancelled = false
    loadHandTracker()
      .then(() => {
        trackerReady.current = true
        if (!cancelled) setHint((current) => (current === 'Camera off' ? 'Gestures ready' : current))
      })
      .catch((error: unknown) => {
        // Turning the camera on retries the load and reports a failure there.
        console.warn('Hand tracking preload failed', error)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    explodeRef.current = explode
  }, [explode])

  useEffect(() => {
    settingsRef.current = settings
  }, [settings])

  useEffect(() => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas || attempt === 0) return

    let stopped = false
    let frame = 0
    let connections: ReadonlyArray<{ start: number; end: number }> = []
    let landmarker: RunningLandmarker | null = null
    const memory = createGestureMemory()
    if (calibrationRef.current) memory.calibrated = true
    let listening = false
    const context = canvas.getContext('2d')

    const setPhase = (phase: CameraPhase, message: string) => {
      if (stopped) return
      setHint(message)
      setFailed(phase === 'denied' || phase === 'error')
      onPhase(phase)
    }

    const drawHand = (landmarks: Landmark[], role: 'main' | 'support') => {
      if (!context) return
      const width = canvas.width
      const height = canvas.height
      context.lineWidth = 2
      context.strokeStyle = role === 'main' ? 'rgba(61, 206, 180, 0.9)' : 'rgba(226, 182, 87, 0.9)'
      context.fillStyle = role === 'main' ? '#f3e6d4' : '#fbe7b5'
      context.beginPath()
      for (const connection of connections) {
        const start = landmarks[connection.start]
        const end = landmarks[connection.end]
        if (!start || !end) continue
        context.moveTo(start.x * width, start.y * height)
        context.lineTo(end.x * width, end.y * height)
      }
      context.stroke()
      for (const landmark of landmarks) {
        context.beginPath()
        context.arc(landmark.x * width, landmark.y * height, 3.2, 0, Math.PI * 2)
        context.fill()
      }
    }

    const loop = () => {
      if (stopped) return
      frame = requestAnimationFrame(loop)
      if (!landmarker || video.readyState < 2) return
      if (video.videoWidth && canvas.width !== video.videoWidth) {
        canvas.width = video.videoWidth
        canvas.height = video.videoHeight
      }
      const result = landmarker.detectForVideo(video, performance.now())
      const hands: HandSample[] = result.landmarks.map((landmarks, index) => {
        const category = result.handedness[index]?.[0]
        const name = category?.categoryName
        return {
          landmarks: landmarks as Landmark[],
          handedness: name === 'Left' || name === 'Right' ? name : null,
          confidence: category?.score ?? 0,
        }
      })
      if (context) {
        context.clearRect(0, 0, canvas.width, canvas.height)
        // Same ordering as the gesture engine: the hand on the user's right is the main hand.
        const seen = hands
          .filter((hand) => hand.confidence >= 0.5)
          .sort((a, b) => (a.landmarks[0]?.x ?? 0) - (b.landmarks[0]?.x ?? 0))
        seen.forEach((hand, index) => drawHand(hand.landmarks, index === 0 ? 'main' : 'support'))
      }
      const options = settingsRef.current
      const step = stepGesture(hands, memory, performance.now(), explodeRef.current, {
        sensitivity: options.sensitivity,
        enabled: options.enabled,
        calibration: calibrationRef.current,
        calibrate: calibrationRef.current == null,
      })
      if (step.calibration) {
        calibrationRef.current = step.calibration
        memory.calibrated = true
        saveGestureCalibration(step.calibration)
        setHint('Hand tracking on')
      }
      if (step.orbitX || step.orbitY) bridge.orbit?.(step.orbitX, step.orbitY)
      if (step.zoom) bridge.zoom?.(step.zoom)
      if (step.twist) bridge.twist?.(step.twist)
      if (step.dolly) bridge.dolly?.(step.dolly)
      if (step.explode != null) bridge.explode?.(step.explode)
      if (step.listen !== listening) {
        listening = step.listen
        bridge.listen?.(step.listen)
      }
      if (step.aim) {
        const id = bridge.aim?.(step.aim.x, step.aim.y) ?? null
        if (id) aimRef.current?.(id)
      } else {
        aimRef.current?.(null)
      }
      if (step.select) bridge.select?.()
      if (step.reset) bridge.reset?.()
      if (step.peel) bridge.peel?.(step.peel)
      if (step.labels) onChip(bridge.labels?.() ?? 'Labels')
      else if (step.isolate) onChip(bridge.isolate?.() ?? 'Isolate')
      else if (step.details) onChip(bridge.details?.() ?? 'Details')
      else if (step.cyclePack) onChip(bridge.cyclePack?.() ?? 'Next pack')
      else if (step.structure) onChip(bridge.structure?.(step.structure) ?? step.chip ?? 'Next structure')
      else if (step.focus) onChip(bridge.focusSelected?.() ?? 'Focus')
      else if (step.chip) onChip(step.chip)
      if (!hands.length) onLabel('Show your hands')
      else if (step.hands >= 2 && !step.label.startsWith('Two')) onLabel(`Two hands · ${step.label}`)
      else onLabel(step.label)
    }

    const start = async () => {
      setPhase('starting', 'Opening camera…')
      let stream: MediaStream
      try {
        stream = await openCamera(() => stopped)
      } catch (error) {
        console.error('Camera failed to open', error)
        const failure = cameraMessage(error)
        setPhase(failure.phase, failure.hint)
        if (!stopped) onLabel(failure.label)
        return
      }
      if (stopped) {
        for (const track of stream.getTracks()) track.stop()
        return
      }
      video.srcObject = stream
      try {
        await video.play()
      } catch (error) {
        if (stopped) return
        console.warn('video.play() was interrupted; relying on autoplay', error)
      }
      canvas.width = video.videoWidth || 640
      canvas.height = video.videoHeight || 480
      try {
        if (!trackerReady.current && !stopped) setHint('Loading hand tracking…')
        const loaded = await loadHandTracker()
        if (stopped) return
        connections = loaded.connections
        landmarker = loaded.landmarker
        setPhase('live', calibrationRef.current ? 'Hand tracking on · two hands' : 'Show an open palm to calibrate')
        onLabel('Show your hands')
        frame = requestAnimationFrame(loop)
      } catch (error) {
        console.error('Hand tracking model failed to load', error)
        setPhase('error', 'Hand tracking failed to load. Mouse controls are active.')
        if (!stopped) onLabel('Mouse only')
      }
    }

    void start()

    return () => {
      stopped = true
      if (listening) bridge.listen?.(false)
      cancelAnimationFrame(frame)
      landmarker = null
      const stream = video.srcObject
      if (stream instanceof MediaStream) {
        for (const track of stream.getTracks()) track.stop()
      }
      video.srcObject = null
      if (context) context.clearRect(0, 0, canvas.width, canvas.height)
    }
  }, [attempt, onChip, onLabel, onPhase])

  const turnOff = () => {
    setAttempt(0)
    setFailed(false)
    setHint('Camera off')
    onPhase('off')
    onLabel('Camera off')
  }

  return (
    <div className="hand-pip" aria-busy={attempt > 0 && !failed && hint === 'Loading hand tracking…'}>
      <div className="hand-stage">
        <video ref={videoRef} muted playsInline autoPlay />
        <canvas ref={canvasRef} />
      </div>
      <p>{hint}</p>
      {attempt === 0 ? (
        <button type="button" onClick={() => setAttempt(1)}>
          Turn camera on
        </button>
      ) : !failed ? (
        <button type="button" onClick={turnOff}>
          Turn camera off
        </button>
      ) : null}
      {failed ? (
        <button type="button" onClick={() => setAttempt((value) => value + 1)}>
          Try camera again
        </button>
      ) : null}
    </div>
  )
}
