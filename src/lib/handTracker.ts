import type { Landmark } from './gestures.ts'

export type RunningLandmarker = {
  detectForVideo: (video: HTMLVideoElement, now: number) => {
    landmarks: Landmark[][]
    handedness: { categoryName?: string; score?: number }[][]
  }
  close: () => void
}

export type PreparedTracker = {
  landmarker: RunningLandmarker
  connections: ReadonlyArray<{ start: number; end: number }>
}

const WASM_BASE = '/mediapipe'
const MODEL_PATH = '/mediapipe/hand_landmarker.task'

let preparedTracker: Promise<PreparedTracker> | null = null
let ready = false

/** True once the model has loaded. The lab can then start tracking without a wait. */
export function handTrackerReady(): boolean {
  return ready
}

/**
 * Loads MediaPipe and the hand model once per page. Every caller shares the same
 * promise, so starting it early (before sign-in finishes) makes the lab's call instant.
 */
export function loadHandTracker(): Promise<PreparedTracker> {
  if (!preparedTracker) {
    preparedTracker = (async () => {
      const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision')
      const vision = await FilesetResolver.forVisionTasks(WASM_BASE)
      const create = (delegate: 'GPU' | 'CPU') =>
        HandLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: MODEL_PATH, delegate },
          runningMode: 'VIDEO',
          numHands: 2,
        })
      let landmarker
      try {
        landmarker = await create('GPU')
      } catch {
        landmarker = await create('CPU')
      }
      ready = true
      return { landmarker, connections: HandLandmarker.HAND_CONNECTIONS }
    })().catch((error: unknown) => {
      preparedTracker = null
      throw error
    })
  }
  return preparedTracker
}
