export type Landmark = { x: number; y: number; z: number }

export type GestureMemory = {
  seen: boolean
  smoothX: number
  smoothY: number
  pinch: boolean
  pinchX: number
  pinchY: number
  pinchMoved: number
  pinchZooming: boolean
  pinchStarted: number
  fistSince: number | null
  fistFired: boolean
  spreading: boolean
  explode: number
  ignoreSpreadUntil: number
  peeling: boolean
  peelY: number
  peelAccum: number
  peelLockUntil: number
}

export type GestureStep = {
  orbitX: number
  orbitY: number
  zoom: number
  explode: number | null
  select: boolean
  reset: boolean
  peel: -1 | 0 | 1
  label: string
}

function blank(label: string): GestureStep {
  return {
    orbitX: 0,
    orbitY: 0,
    zoom: 0,
    explode: null,
    select: false,
    reset: false,
    peel: 0,
    label,
  }
}

export function createGestureMemory(): GestureMemory {
  return {
    seen: false,
    smoothX: 0,
    smoothY: 0,
    pinch: false,
    pinchX: 0,
    pinchY: 0,
    pinchMoved: 0,
    pinchZooming: false,
    pinchStarted: 0,
    fistSince: null,
    fistFired: false,
    spreading: false,
    explode: 0,
    ignoreSpreadUntil: 0,
    peeling: false,
    peelY: 0,
    peelAccum: 0,
    peelLockUntil: 0,
  }
}

function distance(a: Landmark, b: Landmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function fingerExtended(landmarks: Landmark[], tip: number, mcp: number): boolean {
  return distance(landmarks[tip]!, landmarks[0]!) > distance(landmarks[mcp]!, landmarks[0]!) * 1.12
}

export function stepGesture(
  landmarks: Landmark[] | null,
  memory: GestureMemory,
  now: number,
  explodeSeed: number,
): GestureStep {
  if (!landmarks || landmarks.length < 21) {
    memory.seen = false
    memory.pinch = false
    memory.fistSince = null
    memory.fistFired = false
    memory.spreading = false
    memory.peeling = false
    return blank('No hand')
  }

  const palm = Math.max(distance(landmarks[0]!, landmarks[9]!), 0.04)
  const pinchRatio = distance(landmarks[4]!, landmarks[8]!) / palm
  const spreadRatio = distance(landmarks[4]!, landmarks[20]!) / palm
  const extendedCount = [
    fingerExtended(landmarks, 8, 5),
    fingerExtended(landmarks, 12, 9),
    fingerExtended(landmarks, 16, 13),
    fingerExtended(landmarks, 20, 17),
  ].filter(Boolean).length
  const middlePinch = distance(landmarks[4]!, landmarks[12]!) / palm < 0.5
  const fist = extendedCount === 0 && distance(landmarks[4]!, landmarks[9]!) < palm * 0.9
  const pinching = pinchRatio < 0.48

  const mirroredX = 1 - landmarks[0]!.x
  const mirroredY = landmarks[0]!.y
  let orbitX = 0
  let orbitY = 0
  if (!memory.seen) {
    memory.seen = true
    memory.smoothX = mirroredX
    memory.smoothY = mirroredY
  } else {
    const previousX = memory.smoothX
    const previousY = memory.smoothY
    memory.smoothX += (mirroredX - memory.smoothX) * 0.45
    memory.smoothY += (mirroredY - memory.smoothY) * 0.45
    orbitX = memory.smoothX - previousX
    orbitY = memory.smoothY - previousY
    if (Math.hypot(orbitX, orbitY) < 0.0016) {
      orbitX = 0
      orbitY = 0
    }
  }

  if (fist) {
    if (memory.fistSince == null) memory.fistSince = now
    memory.pinch = false
    memory.spreading = false
    memory.peeling = false
    const step = blank('Fist')
    if (now - memory.fistSince > 420 && !memory.fistFired) {
      memory.fistFired = true
      memory.ignoreSpreadUntil = now + 700
      step.reset = true
    }
    return step
  }
  memory.fistSince = null
  memory.fistFired = false

  if (!pinching && middlePinch && pinchRatio > 0.55) {
    const tipY = landmarks[12]!.y
    if (!memory.peeling) {
      memory.peeling = true
      memory.peelY = tipY
      memory.peelAccum = 0
      memory.spreading = false
      return blank('Peel')
    }
    const dy = tipY - memory.peelY
    memory.peelY = tipY
    memory.peelAccum += dy
    const step = blank('Peel')
    if (now >= memory.peelLockUntil && Math.abs(memory.peelAccum) > 0.045) {
      step.peel = memory.peelAccum > 0 ? -1 : 1
      memory.peelAccum = 0
      memory.peelLockUntil = now + 450
    }
    return step
  }
  memory.peeling = false

  if (pinching) {
    const tipX = 1 - landmarks[8]!.x
    const tipY = landmarks[8]!.y
    if (!memory.pinch) {
      memory.pinch = true
      memory.pinchX = tipX
      memory.pinchY = tipY
      memory.pinchMoved = 0
      memory.pinchZooming = false
      memory.pinchStarted = now
      memory.spreading = false
      return blank('Pinch')
    }
    const dx = tipX - memory.pinchX
    const dy = tipY - memory.pinchY
    memory.pinchX = tipX
    memory.pinchY = tipY
    memory.pinchMoved += Math.hypot(dx, dy)
    if (memory.pinchMoved > 0.028) memory.pinchZooming = true
    const step = blank(memory.pinchZooming ? 'Pinch zoom' : 'Pinch')
    if (memory.pinchZooming) step.zoom = -dy
    return step
  }

  let select = false
  if (memory.pinch) {
    select = !memory.pinchZooming && memory.pinchMoved < 0.028 && now - memory.pinchStarted < 700
    memory.pinch = false
  }

  const spreadPose = spreadRatio > 1.38 && pinchRatio > 0.7 && extendedCount >= 3
  if (spreadPose && now >= memory.ignoreSpreadUntil) {
    if (!memory.spreading) {
      memory.spreading = true
      memory.explode = explodeSeed
    }
    const mapped = clamp((spreadRatio - 1.28) / 0.95, 0, 1)
    memory.explode += (mapped - memory.explode) * 0.35
    return { ...blank('Spread'), explode: memory.explode, select }
  }
  memory.spreading = false

  const step = blank(extendedCount >= 3 ? 'Open palm' : 'Hand')
  step.select = select
  if (extendedCount >= 3) {
    step.orbitX = orbitX
    step.orbitY = orbitY
  }
  return step
}
