import { createOneEuro, stepOneEuro, type OneEuroFilter } from './oneEuro.ts'

export type Landmark = { x: number; y: number; z: number }

export const GESTURE_IDS = [
  'orbit',
  'pinch',
  'pinch-zoom',
  'pinch-hold',
  'spread',
  'fist',
  'point',
  'swipe',
  'circle',
  'two-zoom',
  'two-twist',
  'two-explode',
  'thumb-up',
  'thumb-down',
  'peace',
  'three',
  'ok',
  'palm-push',
  'listen',
] as const

export type GestureId = (typeof GESTURE_IDS)[number]

export type GestureCalibration = {
  pinch: number
  spread: number
  palm: number
}

export type GestureOptions = {
  sensitivity?: number
  enabled?: Partial<Record<GestureId, boolean>>
  calibration?: GestureCalibration | null
  calibrate?: boolean
}

export type HandSample = {
  landmarks: Landmark[]
  handedness: 'Left' | 'Right' | null
  confidence: number
}

export type GesturePose =
  | 'none'
  | 'fist'
  | 'ok'
  | 'pinch'
  | 'point'
  | 'peace'
  | 'three'
  | 'thumb-up'
  | 'thumb-down'
  | 'spread'
  | 'open'
  | 'push'
  | 'shaka'
  | 'two-zoom'
  | 'two-twist'
  | 'two-explode'

export type GestureMemory = {
  pose: GesturePose
  candidate: GesturePose
  candidateSince: number
  poseSince: number
  cooldownUntil: number
  firedKey: string | null
  pinchZooming: boolean
  pinchMoved: number
  pinchStarted: number
  isolateFired: boolean
  pinchX: number
  pinchY: number
  pointStartX: number
  pointStartY: number
  pointFired: boolean
  /** Fingertip position where the current heading segment started. */
  circleX: number
  circleY: number
  circleHeading: number | null
  /** Recent signed heading turns of the fingertip path. */
  circleTurns: { t: number; turn: number }[]
  circling: boolean
  explode: number
  ignoreSpreadUntil: number
  orbitX: number
  orbitY: number
  orbitVX: number
  orbitVY: number
  inertiaUntil: number
  prevWristX: number | null
  prevWristY: number | null
  palmValue: number | null
  palmFilter: OneEuroFilter
  twoDist: number | null
  twoAngle: number | null
  fingers: boolean[]
  listening: boolean
  pinchHeld: boolean
  pinchArmed: boolean
  spreadHeld: boolean
  filters: OneEuroFilter[] | null
  filterHand: 'Left' | 'Right' | null
  filtersB: OneEuroFilter[] | null
  seenUntil: number
  calibrated: boolean
  /** Pose of the support hand (the second hand in view), debounced on its own. */
  supportPose: GesturePose
  supportCandidate: GesturePose
  supportSince: number
  supportFired: GesturePose | null
}

export type GestureStep = {
  orbitX: number
  orbitY: number
  zoom: number
  twist: number
  dolly: number
  explode: number | null
  select: boolean
  reset: boolean
  peel: -1 | 0 | 1
  labels: boolean
  cyclePack: boolean
  structure: -1 | 0 | 1
  details: boolean
  isolate: boolean
  focus: boolean
  /** Hands in view that passed the confidence floor. */
  hands: number
  chip: string | null
  label: string
  calibration: GestureCalibration | null
  listen: boolean
  aim: { x: number; y: number } | null
}

const EXTEND_ENTER = 2.05
const EXTEND_EXIT = 1.65
const MIN_CONFIDENCE = 0.55

export function createGestureMemory(): GestureMemory {
  return {
    pose: 'none',
    candidate: 'none',
    candidateSince: 0,
    poseSince: 0,
    cooldownUntil: 0,
    firedKey: null,
    pinchZooming: false,
    pinchMoved: 0,
    pinchStarted: 0,
    isolateFired: false,
    pinchX: 0,
    pinchY: 0,
    pointStartX: 0,
    pointStartY: 0,
    pointFired: false,
    circleX: 0,
    circleY: 0,
    circleHeading: null,
    circleTurns: [],
    circling: false,
    explode: 0,
    ignoreSpreadUntil: 0,
    orbitX: 0,
    orbitY: 0,
    orbitVX: 0,
    orbitVY: 0,
    inertiaUntil: 0,
    prevWristX: null,
    prevWristY: null,
    palmValue: null,
    palmFilter: createOneEuro({ minCutoff: 1.4, beta: 0.02, dCutoff: 1 }),
    twoDist: null,
    twoAngle: null,
    fingers: [false, false, false, false, false],
    listening: false,
    pinchHeld: false,
    pinchArmed: false,
    spreadHeld: false,
    filters: null,
    filterHand: null,
    filtersB: null,
    seenUntil: 0,
    calibrated: false,
    supportPose: 'none',
    supportCandidate: 'none',
    supportSince: 0,
    supportFired: null,
  }
}

function blank(label: string): GestureStep {
  return {
    orbitX: 0,
    orbitY: 0,
    zoom: 0,
    twist: 0,
    dolly: 0,
    explode: null,
    select: false,
    reset: false,
    peel: 0,
    labels: false,
    cyclePack: false,
    structure: 0,
    details: false,
    isolate: false,
    focus: false,
    hands: 0,
    chip: null,
    label,
    calibration: null,
    listen: false,
    aim: null,
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function distance(a: Landmark, b: Landmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
}

function angleAt(a: Landmark, b: Landmark, c: Landmark): number {
  const v1x = a.x - b.x
  const v1y = a.y - b.y
  const v1z = a.z - b.z
  const v2x = c.x - b.x
  const v2y = c.y - b.y
  const v2z = c.z - b.z
  const dot = v1x * v2x + v1y * v2y + v1z * v2z
  const denom = Math.hypot(v1x, v1y, v1z) * Math.hypot(v2x, v2y, v2z) || 1
  return Math.acos(clamp(dot / denom, -1, 1))
}

function sensitivityOf(options?: GestureOptions): number {
  return clamp(options?.sensitivity ?? 1, 0.6, 1.5)
}

function allow(options: GestureOptions | undefined, id: GestureId): boolean {
  return options?.enabled?.[id] !== false
}

function smoothLandmarks(filters: OneEuroFilter[] | null, landmarks: Landmark[], now: number, snap: boolean): { filters: OneEuroFilter[]; points: Landmark[] } {
  let bank = filters
  if (!bank || snap || bank.length !== landmarks.length * 3) {
    bank = landmarks.flatMap(() => [
      createOneEuro({ minCutoff: 1.15, beta: 0.045, dCutoff: 1 }),
      createOneEuro({ minCutoff: 1.15, beta: 0.045, dCutoff: 1 }),
      createOneEuro({ minCutoff: 1.15, beta: 0.04, dCutoff: 1 }),
    ])
  }
  const points = landmarks.map((landmark, index) => ({
    x: stepOneEuro(bank![index * 3]!, landmark.x, now),
    y: stepOneEuro(bank![index * 3 + 1]!, landmark.y, now),
    z: stepOneEuro(bank![index * 3 + 2]!, landmark.z, now),
  }))
  return { filters: bank, points }
}

export type HandCues = {
  palm: number
  pinch: number
  spread: number
  angles: number[]
  extended: boolean[]
  thumbUp: boolean
  thumbDown: boolean
  wrist: Landmark
  indexTip: Landmark
}

/** Joint-angle reading of one hand. Distances are divided by wrist-to-middle-MCP length. */
export function measureHand(landmarks: Landmark[], handedness: 'Left' | 'Right' | null): HandCues {
  const palm = Math.max(distance(landmarks[0]!, landmarks[9]!), 1e-4)
  const angles = [
    angleAt(landmarks[2]!, landmarks[3]!, landmarks[4]!),
    angleAt(landmarks[5]!, landmarks[6]!, landmarks[7]!),
    angleAt(landmarks[9]!, landmarks[10]!, landmarks[11]!),
    angleAt(landmarks[13]!, landmarks[14]!, landmarks[15]!),
    angleAt(landmarks[17]!, landmarks[18]!, landmarks[19]!),
  ]
  const extended = angles.map((angle) => angle > EXTEND_ENTER)
  const thumbSide =
    handedness === 'Left'
      ? landmarks[4]!.x > landmarks[17]!.x
      : handedness === 'Right'
        ? landmarks[4]!.x < landmarks[17]!.x
        : true
  const thumbAbove = landmarks[4]!.y < landmarks[0]!.y - palm * 0.35
  const thumbBelow = landmarks[4]!.y > landmarks[0]!.y + palm * 0.28
  return {
    palm,
    pinch: distance(landmarks[4]!, landmarks[8]!) / palm,
    spread: distance(landmarks[4]!, landmarks[20]!) / palm,
    angles,
    extended,
    thumbUp: extended[0]! && thumbAbove && thumbSide && !extended[1] && !extended[2] && !extended[3] && !extended[4],
    thumbDown: extended[0]! && thumbBelow && thumbSide && !extended[1] && !extended[2] && !extended[3] && !extended[4],
    wrist: landmarks[0]!,
    indexTip: landmarks[8]!,
  }
}

function latchHigh(held: boolean, value: number, enter: number, exit: number): boolean {
  return held ? value > exit : value > enter
}

function latchLow(held: boolean, value: number, enter: number, exit: number): boolean {
  return held ? value < exit : value < enter
}

function updateFingers(memory: GestureMemory, angles: number[]): boolean[] {
  memory.fingers = angles.map((angle, index) => {
    const held = memory.fingers[index] ?? false
    return held ? angle > EXTEND_EXIT : angle > EXTEND_ENTER
  })
  return memory.fingers
}

type Thresholds = { pinchEnter: number; pinchExit: number; spreadEnter: number; spreadExit: number }

function thresholds(options: GestureOptions | undefined, sensitivity: number): Thresholds {
  const calibratedPinch = options?.calibration?.pinch
  const calibratedSpread = options?.calibration?.spread
  const pinchEnter = clamp((calibratedPinch != null ? calibratedPinch * 0.62 : 0.42) * (0.85 + sensitivity * 0.15), 0.22, 0.62)
  const spreadEnter = clamp(calibratedSpread != null ? calibratedSpread * 0.86 : 1.42, 1.15, 2.4)
  return {
    pinchEnter,
    pinchExit: pinchEnter + 0.16,
    spreadEnter,
    spreadExit: Math.max(1.05, spreadEnter - 0.18),
  }
}

function shakaCue(cues: HandCues): boolean {
  const [thumb, index, middle, ring, pinky] = cues.extended
  return Boolean(thumb && pinky && !index && !middle && !ring)
}

function pointCue(cues: HandCues): boolean {
  const [, index, middle, ring, pinky] = cues.extended
  return Boolean(index && !middle && !ring && !pinky)
}

function rawPose(cues: HandCues, fingers: boolean[], pinch: boolean, spread: boolean, pushing: boolean): GesturePose {
  const [, index, middle, ring, pinky] = fingers
  const count = [index, middle, ring, pinky].filter(Boolean).length
  if (pinch && middle && ring && pinky && !index) return 'ok'
  if (pinch) return 'pinch'
  if (cues.thumbUp) return 'thumb-up'
  if (cues.thumbDown) return 'thumb-down'
  if (index && !middle && !ring && !pinky) return 'point'
  if (index && middle && !ring && !pinky) return 'peace'
  if (index && middle && ring && !pinky) return 'three'
  if (fingers[0] && pinky && !index && !middle && !ring) return 'shaka'
  if (count === 0 && !fingers[0]) return 'fist'
  if (spread && count >= 3) return 'spread'
  if (count >= 3 && pushing) return 'push'
  if (count >= 3) return 'open'
  return 'none'
}

function engage(memory: GestureMemory, next: GesturePose, now: number, holdMs: number): GesturePose {
  if (memory.pose === next) {
    memory.candidate = next
    memory.candidateSince = now
    return next
  }
  if (memory.candidate !== next) {
    memory.candidate = next
    memory.candidateSince = now
    return memory.pose
  }
  if (now - memory.candidateSince >= holdMs) {
    memory.pose = next
    memory.firedKey = null
    return next
  }
  return memory.pose
}

function fire(memory: GestureMemory, key: string, now: number, cooldownMs: number): boolean {
  if (memory.firedKey === key) return false
  if (now < memory.cooldownUntil) return false
  memory.firedKey = key
  memory.cooldownUntil = now + cooldownMs
  return true
}

function orbitFromWrist(memory: GestureMemory, wrist: Landmark, now: number, sensitivity: number, active: boolean): { x: number; y: number } {
  const x = 1 - wrist.x
  const y = wrist.y
  if (memory.prevWristX == null || memory.prevWristY == null) {
    memory.prevWristX = x
    memory.prevWristY = y
    return { x: 0, y: 0 }
  }
  let dx = x - memory.prevWristX
  let dy = y - memory.prevWristY
  memory.prevWristX = x
  memory.prevWristY = y
  const dead = 0.0024 / sensitivity
  const maxStep = 0.02 * sensitivity
  if (Math.hypot(dx, dy) < dead) {
    dx = 0
    dy = 0
  }
  dx = clamp(dx, -maxStep, maxStep)
  dy = clamp(dy, -maxStep, maxStep)
  if (active) {
    memory.orbitVX = dx
    memory.orbitVY = dy
    memory.inertiaUntil = now + 420
    return { x: dx, y: dy }
  }
  if (now < memory.inertiaUntil && (memory.orbitVX !== 0 || memory.orbitVY !== 0)) {
    memory.orbitVX *= 0.78
    memory.orbitVY *= 0.78
    if (Math.hypot(memory.orbitVX, memory.orbitVY) < dead) {
      memory.orbitVX = 0
      memory.orbitVY = 0
    }
    return { x: memory.orbitVX, y: memory.orbitVY }
  }
  memory.orbitVX = 0
  memory.orbitVY = 0
  return { x: 0, y: 0 }
}

function lost(memory: GestureMemory, now: number, sensitivity: number): GestureStep {
  const step = blank(now - memory.seenUntil > 280 ? 'No hand' : 'Low confidence')
  if (now < memory.inertiaUntil) {
    memory.orbitVX *= 0.78
    memory.orbitVY *= 0.78
    if (Math.hypot(memory.orbitVX, memory.orbitVY) >= 0.0024 / sensitivity) {
      step.orbitX = memory.orbitVX
      step.orbitY = memory.orbitVY
      step.label = 'Coasting'
    } else {
      memory.orbitVX = 0
      memory.orbitVY = 0
    }
  }
  if (now - memory.seenUntil > 280) {
    memory.pose = 'none'
    memory.candidate = 'none'
    memory.filters = null
    memory.filtersB = null
    memory.prevWristX = null
    memory.prevWristY = null
    memory.twoDist = null
    memory.twoAngle = null
    memory.palmValue = null
    memory.listening = false
    memory.supportPose = 'none'
    memory.supportCandidate = 'none'
    memory.supportFired = null
  }
  return step
}

function releasePinch(memory: GestureMemory, now: number, isolateMs: number, step: GestureStep, options: GestureOptions | undefined) {
  const brief = !memory.pinchZooming && !memory.isolateFired && now - memory.pinchStarted < isolateMs
  if (brief && allow(options, 'pinch')) {
    step.select = true
    step.chip = 'Select'
  }
  memory.pinchZooming = false
  memory.pinchMoved = 0
  memory.isolateFired = false
}

export function stepGesture(
  hands: HandSample[] | null,
  memory: GestureMemory,
  now: number,
  explodeSeed: number,
  options?: GestureOptions,
): GestureStep {
  const sensitivity = sensitivityOf(options)
  const usable = (hands ?? []).filter((hand) => hand.landmarks.length >= 21 && hand.confidence >= MIN_CONFIDENCE)
  if (!usable.length) return lost(memory, now, sensitivity)

  const ordered = [...usable].sort((a, b) => a.landmarks[0]!.x - b.landmarks[0]!.x)
  const primary = ordered[0]!
  const snap = now - memory.seenUntil > 250
  memory.seenUntil = now
  const smoothedPrimary = smoothLandmarks(memory.filters, primary.landmarks, now, snap || memory.filterHand !== primary.handedness)
  memory.filters = smoothedPrimary.filters
  memory.filterHand = primary.handedness
  const second = ordered[1]
  let secondPoints: Landmark[] | null = null
  if (second) {
    const smoothedSecond = smoothLandmarks(memory.filtersB, second.landmarks, now, snap)
    memory.filtersB = smoothedSecond.filters
    secondPoints = smoothedSecond.points
  } else {
    memory.filtersB = null
    memory.twoDist = null
    memory.twoAngle = null
    memory.supportPose = 'none'
    memory.supportCandidate = 'none'
    memory.supportFired = null
  }

  const cues = measureHand(smoothedPrimary.points, primary.handedness)
  const fingers = updateFingers(memory, cues.angles)
  const limits = thresholds(options, sensitivity)
  const wasPinching = memory.pinchHeld
  memory.pinchHeld = latchLow(memory.pinchHeld, cues.pinch, limits.pinchEnter, limits.pinchExit)
  memory.spreadHeld = latchHigh(memory.spreadHeld, cues.spread, limits.spreadEnter, limits.spreadExit)
  const palmHat = stepOneEuro(memory.palmFilter, cues.palm, now)
  const palmRate = memory.palmValue == null ? 0 : (palmHat - memory.palmValue) / Math.max(0.016, 0.033)
  memory.palmValue = palmHat
  const pushing = palmRate > 0.11 / sensitivity

  let nextPose = rawPose(cues, fingers, memory.pinchHeld, memory.spreadHeld && now >= memory.ignoreSpreadUntil, pushing)
  if (nextPose === 'spread' && !allow(options, 'spread')) nextPose = 'open'
  if (nextPose === 'push' && !allow(options, 'palm-push')) nextPose = 'open'
  if (nextPose === 'open' && !allow(options, 'orbit')) nextPose = 'none'
  if (nextPose === 'pinch' && !allow(options, 'pinch') && !allow(options, 'pinch-zoom') && !allow(options, 'pinch-hold')) nextPose = 'none'
  if (nextPose === 'point' && !allow(options, 'point') && !allow(options, 'swipe') && !allow(options, 'circle')) nextPose = 'none'
  if (nextPose === 'peace' && !allow(options, 'peace')) nextPose = 'none'
  if (nextPose === 'three' && !allow(options, 'three')) nextPose = 'none'
  if (nextPose === 'ok' && !allow(options, 'ok')) nextPose = 'none'
  if (nextPose === 'fist' && !allow(options, 'fist')) nextPose = 'none'
  if (nextPose === 'thumb-up' && !allow(options, 'thumb-up')) nextPose = 'none'
  if (nextPose === 'thumb-down' && !allow(options, 'thumb-down')) nextPose = 'none'
  if (nextPose === 'shaka' && !allow(options, 'listen')) nextPose = 'none'

  const holdMs = nextPose === 'open' || nextPose === 'pinch' || nextPose === 'spread' || nextPose === 'push' ? 80 : 260 / sensitivity
  const previous = memory.pose
  const pose = engage(memory, nextPose, now, holdMs)
  if (pose !== previous) memory.poseSince = now

  const step = blank(labelFor(pose))
  step.hands = secondPoints ? 2 : 1
  const isolateMs = 640
  if (wasPinching && !memory.pinchHeld && memory.pinchArmed) {
    releasePinch(memory, now, isolateMs, step, options)
    memory.pinchArmed = false
  }

  const other = secondPoints ? measureHand(secondPoints, second!.handedness) : null
  const offListen = Boolean(other && pose !== 'shaka' && shakaCue(other) && allow(options, 'listen'))
  if (offListen) {
    step.listen = true
    if (!memory.listening) step.chip = 'Listening'
    memory.listening = true
  } else if (pose !== 'shaka') {
    memory.listening = false
  }
  if (other && pose !== 'point' && pointCue(other)) step.aim = aimOf(other.indexTip)
  if (other) supportCommand(memory, other, limits, pose, now, sensitivity, step, options)

  if (other && (pose === 'open' || pose === 'pinch' || pose === 'none' || pose === 'spread')) {
    const otherPinch = other.pinch < limits.pinchEnter
    const otherOpen = other.extended.slice(1).filter(Boolean).length >= 3
    const primaryPinch = memory.pinchHeld
    const primaryOpen = fingers.slice(1).filter(Boolean).length >= 3
    if (primaryPinch && otherPinch && allow(options, 'two-zoom')) {
      memory.pinchZooming = true
      return twoHandZoom(memory, cues, other, now, sensitivity, step)
    }
    if (primaryOpen && otherOpen && !primaryPinch && (allow(options, 'two-twist') || allow(options, 'two-explode'))) {
      return twoHandTwist(memory, cues, other, now, sensitivity, step, explodeSeed, options)
    }
  }

  if (pose === 'pinch' && memory.pinchHeld) {
    memory.pinchArmed = true
    applyPinch(memory, cues, now, sensitivity, isolateMs, step, options)
    return step
  }
  if (pose === 'point') {
    applyPoint(memory, cues, now, sensitivity, step, options)
    return step
  }
  if (pose === 'spread') {
    const mapped = clamp((cues.spread - (limits.spreadEnter - 0.12)) / 0.95, 0, 1)
    if (memory.pose === 'spread' && previous !== 'spread') memory.explode = explodeSeed
    memory.explode += (mapped - memory.explode) * 0.35
    step.explode = memory.explode
    step.label = 'Spread'
    return finish(memory, cues, now, sensitivity, step, false)
  }
  if (pose === 'fist') {
    if (now - memory.poseSince > 420 && fire(memory, 'fist', now, 700)) {
      memory.ignoreSpreadUntil = now + 700
      step.reset = true
      step.chip = 'Reset'
    }
    step.label = 'Fist'
    return step
  }
  if (pose === 'peace' && fire(memory, 'peace', now, 500)) {
    step.labels = true
    step.chip = 'Labels'
  }
  if (pose === 'three' && fire(memory, 'three', now, 500)) {
    step.cyclePack = true
    step.chip = 'Next pack'
  }
  if (pose === 'ok' && fire(memory, 'ok', now, 500)) {
    step.details = true
    step.chip = 'Details'
  }
  if (pose === 'thumb-up' && fire(memory, 'thumb-up', now, 500)) {
    step.focus = true
    step.chip = 'Focus'
  }
  if (pose === 'thumb-down' && fire(memory, 'thumb-down', now, 500)) {
    step.isolate = true
    step.chip = 'Isolate'
  }
  if (pose === 'shaka') {
    step.listen = true
    step.label = 'Talk on or off'
    if (!memory.listening) step.chip = 'Listening'
    memory.listening = true
    return step
  }
  if (pose === 'push' && allow(options, 'palm-push')) {
    step.dolly = clamp(palmRate * 0.55, 0, 0.08 * sensitivity)
    step.label = 'Palm push'
    if (fire(memory, 'push', now, 600)) step.chip = 'Camera back'
    return step
  }
  if (pose === 'open') {
    step.label = 'Open palm'
    if (options?.calibrate && !memory.calibrated && now - memory.poseSince > 420) {
      memory.calibrated = true
      step.calibration = { pinch: cues.pinch, spread: cues.spread, palm: cues.palm }
      step.chip = 'Calibrated'
    }
    return finish(memory, cues, now, sensitivity, step, true)
  }
  return finish(memory, cues, now, sensitivity, step, false)
}

/** Mirrored camera point, mapped into the view as normalized device coordinates. */
export function aimOf(tip: Landmark): { x: number; y: number } {
  return { x: (1 - tip.x) * 2 - 1, y: -(tip.y * 2 - 1) }
}

function labelFor(pose: GesturePose): string {
  if (pose === 'open') return 'Open palm'
  if (pose === 'pinch') return 'Pinch'
  if (pose === 'spread') return 'Spread'
  if (pose === 'fist') return 'Fist'
  if (pose === 'point') return 'Point'
  if (pose === 'peace') return 'Peace'
  if (pose === 'three') return 'Three fingers'
  if (pose === 'ok') return 'OK'
  if (pose === 'thumb-up') return 'Thumbs up'
  if (pose === 'thumb-down') return 'Thumbs down'
  if (pose === 'shaka') return 'Talk on or off'
  if (pose === 'push') return 'Palm push'
  if (pose === 'two-zoom') return 'Two-hand zoom'
  if (pose === 'two-twist') return 'Two-hand rotate'
  if (pose === 'two-explode') return 'Two-hand pull'
  return 'Hand'
}

function finish(memory: GestureMemory, cues: HandCues, now: number, sensitivity: number, step: GestureStep, orbit: boolean): GestureStep {
  const motion = orbitFromWrist(memory, cues.wrist, now, sensitivity, orbit)
  if (orbit) {
    step.orbitX = motion.x
    step.orbitY = motion.y
  } else if (motion.x || motion.y) {
    step.orbitX = motion.x
    step.orbitY = motion.y
    if (step.label === 'Hand' || step.label === 'No hand') step.label = 'Coasting'
  }
  void now
  return step
}

function applyPinch(
  memory: GestureMemory,
  cues: HandCues,
  now: number,
  sensitivity: number,
  isolateMs: number,
  step: GestureStep,
  options: GestureOptions | undefined,
) {
  const tipX = 1 - cues.wrist.x
  const tipY = cues.wrist.y
  if (memory.firedKey !== 'pinch-track') {
    memory.pinchX = tipX
    memory.pinchY = tipY
    memory.pinchMoved = 0
    memory.pinchZooming = false
    memory.isolateFired = false
    memory.pinchStarted = now
    memory.pinchArmed = true
    memory.firedKey = 'pinch-track'
  }
  const dx = tipX - memory.pinchX
  const dy = tipY - memory.pinchY
  memory.pinchX = tipX
  memory.pinchY = tipY
  if (Math.hypot(dx, dy) > 0.002) memory.pinchMoved += Math.hypot(dx, dy)
  const drag = 0.03 / sensitivity
  if (memory.pinchMoved > drag) memory.pinchZooming = true
  if (memory.pinchZooming && allow(options, 'pinch-zoom')) {
    const dead = 0.0016 / sensitivity
    const gain = -dy
    step.zoom = Math.abs(gain) < dead ? 0 : clamp(gain, -0.045 * sensitivity, 0.045 * sensitivity)
    step.label = 'Pinch zoom'
    return
  }
  if (!memory.isolateFired && allow(options, 'pinch-hold') && now - memory.pinchStarted > isolateMs) {
    memory.isolateFired = true
    step.isolate = true
    step.chip = 'Isolate'
  }
  step.label = memory.isolateFired ? 'Pinch hold' : 'Pinch'
}

function applyPoint(
  memory: GestureMemory,
  cues: HandCues,
  now: number,
  sensitivity: number,
  step: GestureStep,
  options: GestureOptions | undefined,
) {
  const tipX = 1 - cues.indexTip.x
  const tipY = cues.indexTip.y
  if (memory.firedKey !== 'point-track') {
    memory.pointStartX = tipX
    memory.pointStartY = tipY
    memory.pointFired = false
    memory.circleX = tipX
    memory.circleY = tipY
    memory.circleHeading = null
    memory.circleTurns = []
    memory.circling = false
    memory.firedKey = 'point-track'
  }
  const swept = trackCircle(memory, cues, tipX, tipY, now, sensitivity)
  if (allow(options, 'circle')) {
    if (!memory.circling && !memory.pointFired && Math.abs(swept.total) >= CIRCLE_ENTER) {
      memory.circling = true
      // A circle is its own gesture: it never also peels or changes structure.
      memory.pointFired = true
      step.chip = 'Spin'
    }
    if (memory.circling) {
      // Clockwise on screen turns the model the same way as moving an open palm right.
      step.twist = clamp(-swept.turn * 0.6, -0.12 * sensitivity, 0.12 * sensitivity)
      step.label = 'Finger spin'
      return
    }
  }
  if (!memory.pointFired) step.aim = aimOf(cues.indexTip)
  const dx = tipX - memory.pointStartX
  const dy = tipY - memory.pointStartY
  const reach = cues.palm * (0.62 / sensitivity)
  step.label = 'Point'
  if (memory.pointFired || Math.max(Math.abs(dx), Math.abs(dy)) < reach) return
  // A path that is already bending is the start of a circle, not a flick.
  if (allow(options, 'circle') && Math.abs(swept.total) >= CIRCLE_BEND) return
  memory.pointFired = true
  if (Math.abs(dx) > Math.abs(dy) && allow(options, 'swipe')) {
    step.structure = dx > 0 ? 1 : -1
    step.chip = dx > 0 ? 'Next structure' : 'Previous structure'
    step.label = step.chip
    return
  }
  if (allow(options, 'point')) {
    step.peel = dy > 0 ? 1 : -1
    step.chip = dy > 0 ? 'Peel deeper' : 'Restore layer'
    step.label = step.chip
  }
  void now
}

/** Heading turn (radians) a fingertip path must sweep within CIRCLE_WINDOW_MS to count as a circle. */
const CIRCLE_ENTER = 2.4
/** A path bent this much holds back a flick so it can become a circle. */
const CIRCLE_BEND = 0.9
const CIRCLE_WINDOW_MS = 900

/**
 * Follows the direction the fingertip travels. A straight flick barely changes direction;
 * a circle keeps turning one way. Returns this frame's turn and the recent total.
 */
function trackCircle(
  memory: GestureMemory,
  cues: HandCues,
  tipX: number,
  tipY: number,
  now: number,
  sensitivity: number,
): { turn: number; total: number } {
  memory.circleTurns = memory.circleTurns.filter((entry) => now - entry.t <= CIRCLE_WINDOW_MS)
  const dx = tipX - memory.circleX
  const dy = tipY - memory.circleY
  const minStep = cues.palm * (0.12 / sensitivity)
  let turn = 0
  if (Math.hypot(dx, dy) >= minStep) {
    const heading = Math.atan2(dy, dx)
    if (memory.circleHeading != null) {
      turn = heading - memory.circleHeading
      if (turn > Math.PI) turn -= Math.PI * 2
      if (turn < -Math.PI) turn += Math.PI * 2
      // A sharp reversal is a back-and-forth, not part of a circle.
      if (Math.abs(turn) > 1.9) turn = 0
      if (turn) memory.circleTurns.push({ t: now, turn })
    }
    memory.circleHeading = heading
    memory.circleX = tipX
    memory.circleY = tipY
  } else if (memory.circling && memory.circleTurns.length === 0) {
    // Finger stopped long enough: end the spin and go back to pointing.
    memory.circling = false
    memory.circleHeading = null
    memory.pointStartX = tipX
    memory.pointStartY = tipY
    memory.pointFired = false
  }
  const total = memory.circleTurns.reduce((sum, entry) => sum + entry.turn, 0)
  return { turn, total }
}

function twoHandZoom(
  memory: GestureMemory,
  primary: HandCues,
  other: HandCues,
  now: number,
  sensitivity: number,
  step: GestureStep,
): GestureStep {
  const span = distance(primary.wrist, other.wrist) / Math.max((primary.palm + other.palm) / 2, 1e-4)
  if (memory.twoDist == null) memory.twoDist = span
  const delta = span - memory.twoDist
  memory.twoDist = span
  memory.twoAngle = null
  const dead = 0.012 / sensitivity
  step.zoom = Math.abs(delta) < dead ? 0 : clamp(delta * 1.4, -0.06 * sensitivity, 0.06 * sensitivity)
  step.label = 'Two-hand zoom'
  step.orbitX = 0
  step.orbitY = 0
  memory.orbitVX = 0
  memory.orbitVY = 0
  void now
  return step
}

function twoHandTwist(
  memory: GestureMemory,
  primary: HandCues,
  other: HandCues,
  now: number,
  sensitivity: number,
  step: GestureStep,
  explodeSeed: number,
  options: GestureOptions | undefined,
): GestureStep {
  const angle = Math.atan2(other.wrist.y - primary.wrist.y, other.wrist.x - primary.wrist.x)
  const span = distance(primary.wrist, other.wrist) / Math.max((primary.palm + other.palm) / 2, 1e-4)
  if (memory.twoAngle == null || memory.twoDist == null) {
    memory.twoAngle = angle
    memory.twoDist = span
    memory.explode = explodeSeed
  }
  let turn = angle - memory.twoAngle
  if (turn > Math.PI) turn -= Math.PI * 2
  if (turn < -Math.PI) turn += Math.PI * 2
  const stretch = span - memory.twoDist
  memory.twoAngle = angle
  memory.twoDist = span
  memory.orbitVX = 0
  memory.orbitVY = 0
  step.label = 'Two hands'

  // Each frame goes to whichever motion is larger, so pulling apart does not also spin the model.
  const turning = Math.abs(turn) >= 0.02 / sensitivity && allow(options, 'two-twist')
  const pulling = Math.abs(stretch) >= 0.03 / sensitivity && allow(options, 'two-explode')
  if (turning && (!pulling || Math.abs(turn) * 4 >= Math.abs(stretch))) {
    step.twist = clamp(turn, -0.12 * sensitivity, 0.12 * sensitivity)
    step.label = 'Two-hand rotate'
  } else if (pulling) {
    memory.explode = clamp(memory.explode + clamp(stretch * 0.14 * sensitivity, -0.06, 0.06), 0, 1)
    step.explode = memory.explode
    step.label = 'Two-hand pull'
  }
  void now
  return step
}

const SUPPORT_POSES: GesturePose[] = ['peace', 'three', 'ok', 'thumb-up', 'thumb-down']

/**
 * The support hand gives one-shot commands while the main hand keeps moving the model.
 * Its pose is debounced apart from the main hand and fires once per hold.
 */
function supportCommand(
  memory: GestureMemory,
  other: HandCues,
  limits: Thresholds,
  mainPose: GesturePose,
  now: number,
  sensitivity: number,
  step: GestureStep,
  options: GestureOptions | undefined,
) {
  const raw = rawPose(other, other.extended, other.pinch < limits.pinchEnter, false, false)
  const next = SUPPORT_POSES.includes(raw) ? raw : 'none'
  if (next !== memory.supportCandidate) {
    memory.supportCandidate = next
    memory.supportSince = now
  }
  if (now - memory.supportSince >= 260 / sensitivity) memory.supportPose = next
  const pose = memory.supportPose
  if (pose === 'none') {
    memory.supportFired = null
    return
  }
  if (memory.supportFired === pose || pose === mainPose) return
  memory.supportFired = pose
  if (pose === 'peace' && allow(options, 'peace')) {
    step.labels = true
    step.chip = 'Labels'
  } else if (pose === 'three' && allow(options, 'three')) {
    step.cyclePack = true
    step.chip = 'Next pack'
  } else if (pose === 'ok' && allow(options, 'ok')) {
    step.details = true
    step.chip = 'Details'
  } else if (pose === 'thumb-up' && allow(options, 'thumb-up')) {
    step.focus = true
    step.chip = 'Focus'
  } else if (pose === 'thumb-down' && allow(options, 'thumb-down')) {
    step.isolate = true
    step.chip = 'Isolate'
  }
}
