import assert from 'node:assert/strict'
import { test } from 'node:test'
import { aimOf, createGestureMemory, measureHand, stepGesture, type GestureOptions, type HandSample, type Landmark } from './gestures.ts'

type PoseName = 'open' | 'spread' | 'fist' | 'pinch' | 'point' | 'peace' | 'three' | 'ok' | 'thumb-up' | 'thumb-down' | 'shaka'

function add(a: Landmark, b: Landmark): Landmark {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z }
}

function mul(a: Landmark, scale: number): Landmark {
  return { x: a.x * scale, y: a.y * scale, z: a.z * scale }
}

function norm(a: Landmark): Landmark {
  const length = Math.hypot(a.x, a.y, a.z) || 1
  return mul(a, 1 / length)
}

function straight(mcp: Landmark): [Landmark, Landmark, Landmark, Landmark] {
  const dir = norm(mcp)
  const pip = add(mcp, mul(dir, 0.34))
  const dip = add(pip, mul(dir, 0.26))
  const tip = add(dip, mul(dir, 0.22))
  return [mcp, pip, dip, tip]
}

function curled(mcp: Landmark): [Landmark, Landmark, Landmark, Landmark] {
  const dir = norm(mcp)
  const pip = add(mcp, mul(dir, 0.26))
  const dip = add(mcp, mul(dir, 0.06))
  const tip = add(mcp, mul(dir, -0.16))
  return [mcp, pip, dip, tip]
}

function poseLandmarks(pose: PoseName, origin = { x: 0.5, y: 0.55, z: 0 }, palm = 0.16): Landmark[] {
  const indexMcp = { x: -0.22, y: -0.78, z: 0 }
  const middleMcp = { x: 0, y: -1, z: 0 }
  const ringMcp = { x: 0.24, y: -0.76, z: 0 }
  const pinkyMcp = { x: 0.28, y: -0.62, z: 0 }
  const openThumb: Landmark[] = [
    { x: -0.1, y: -0.14, z: 0 },
    { x: -0.16, y: -0.24, z: 0 },
    { x: -0.2, y: -0.32, z: 0 },
    { x: -0.24, y: -0.38, z: 0 },
  ]
  const wideThumb: Landmark[] = [
    { x: -0.28, y: -0.08, z: 0 },
    { x: -0.58, y: -0.12, z: 0 },
    { x: -0.82, y: -0.14, z: 0 },
    { x: -1.05, y: -0.16, z: 0 },
  ]
  const foldedThumb: Landmark[] = [
    { x: 0.08, y: -0.12, z: 0 },
    { x: 0.18, y: -0.16, z: 0 },
    { x: 0.12, y: -0.02, z: 0 },
    { x: 0.04, y: -0.06, z: 0 },
  ]
  const upThumb: Landmark[] = [
    { x: -0.12, y: -0.2, z: 0 },
    { x: -0.16, y: -0.48, z: 0 },
    { x: -0.18, y: -0.74, z: 0 },
    { x: -0.2, y: -1.05, z: 0 },
  ]
  const downThumb: Landmark[] = [
    { x: 0.08, y: 0.08, z: 0 },
    { x: 0.12, y: 0.32, z: 0 },
    { x: 0.14, y: 0.58, z: 0 },
    { x: 0.16, y: 0.88, z: 0 },
  ]

  const finger = (name: 'index' | 'middle' | 'ring' | 'pinky', mcp: Landmark) => {
    const stretch = pose === 'spread' && (name === 'index' || name === 'pinky')
    if (pose === 'open' || pose === 'spread') return straight(stretch ? { x: mcp.x * 1.7, y: mcp.y, z: 0 } : mcp)
    if (pose === 'peace' && (name === 'index' || name === 'middle')) return straight(mcp)
    if (pose === 'three' && name !== 'pinky') return straight(mcp)
    if (pose === 'point' && name === 'index') return straight(mcp)
    if (pose === 'shaka' && name === 'pinky') return straight(mcp)
    if (pose === 'ok' && name !== 'index') return straight(mcp)
    return curled(mcp)
  }

  let thumb = openThumb
  if (pose === 'spread') thumb = wideThumb
  if (pose === 'fist' || pose === 'pinch' || pose === 'ok') thumb = foldedThumb
  if (pose === 'thumb-up' || pose === 'shaka') thumb = upThumb
  if (pose === 'thumb-down') thumb = downThumb
  if (pose === 'point' || pose === 'peace' || pose === 'three') thumb = openThumb

  const index = finger('index', indexMcp)
  const middle = finger('middle', middleMcp)
  const ring = finger('ring', ringMcp)
  const pinky = finger('pinky', pinkyMcp)
  if (pose === 'pinch' || pose === 'ok') {
    const meet = index[3]!
    thumb = [
      { x: meet.x + 0.12, y: meet.y + 0.18, z: 0 },
      { x: meet.x + 0.06, y: meet.y + 0.1, z: 0 },
      { x: meet.x + 0.02, y: meet.y + 0.04, z: 0 },
      { x: meet.x, y: meet.y, z: 0 },
    ]
  }

  const unit = [
    { x: 0, y: 0, z: 0 },
    ...thumb,
    ...index,
    ...middle,
    ...ring,
    ...pinky,
  ]
  return unit.map((point) => ({
    x: origin.x + point.x * palm,
    y: origin.y + point.y * palm,
    z: origin.z + point.z * palm,
  }))
}

function hand(pose: PoseName, origin?: { x: number; y: number; z: number }, palm?: number, confidence = 0.92): HandSample {
  return { landmarks: poseLandmarks(pose, origin, palm), handedness: 'Right', confidence }
}

function frames(
  count: number,
  sample: (index: number) => HandSample[],
  options?: GestureOptions,
  seed = 0,
) {
  const memory = createGestureMemory()
  const steps = []
  for (let index = 0; index < count; index += 1) {
    steps.push(stepGesture(sample(index), memory, index * 40, seed, options))
  }
  return steps
}

test('open, pinch, spread, and thumb poses read as those signs', () => {
  const open = measureHand(poseLandmarks('open'), 'Right')
  assert.deepEqual(open.extended, [true, true, true, true, true])
  assert.ok(open.pinch > 0.55)
  assert.ok(open.spread < 1.42)

  const spread = measureHand(poseLandmarks('spread'), 'Right')
  assert.ok(spread.spread > 1.5)
  assert.ok(spread.extended.slice(1).every(Boolean))

  const pinch = measureHand(poseLandmarks('pinch'), 'Right')
  assert.ok(pinch.pinch < 0.2)
  assert.equal(pinch.extended[1], false)

  const point = measureHand(poseLandmarks('point'), 'Right')
  assert.deepEqual(point.extended.slice(1), [true, false, false, false])

  const peace = measureHand(poseLandmarks('peace'), 'Right')
  assert.deepEqual(peace.extended.slice(1), [true, true, false, false])

  const three = measureHand(poseLandmarks('three'), 'Right')
  assert.deepEqual(three.extended.slice(1), [true, true, true, false])

  const ok = measureHand(poseLandmarks('ok'), 'Right')
  assert.ok(ok.pinch < 0.2)
  assert.equal(ok.extended[1], false)
  assert.equal(ok.extended[2], true)
  assert.equal(ok.extended[4], true)

  const fist = measureHand(poseLandmarks('fist'), 'Right')
  assert.ok(fist.extended.every((value) => !value))

  const up = measureHand(poseLandmarks('thumb-up'), 'Right')
  assert.equal(up.thumbUp, true)
  const down = measureHand(poseLandmarks('thumb-down'), 'Right')
  assert.equal(down.thumbDown, true)
})

test('pinch thresholds hold at two hand sizes', () => {
  for (const palm of [0.08, 0.22]) {
    const steps = frames(14, () => [hand('pinch', { x: 0.4, y: 0.5, z: 0 }, palm)])
    assert.equal(steps.at(-1)?.label, 'Pinch')
    const released = stepGesture([hand('open', { x: 0.4, y: 0.5, z: 0 }, palm)], createGestureMemory(), 0, 0)
    assert.equal(released.select, false)
    const memory = createGestureMemory()
    let selected = false
    for (let index = 0; index < 10; index += 1) {
      const step = stepGesture([hand('pinch', { x: 0.4, y: 0.5, z: 0 }, palm)], memory, index * 40, 0)
      selected ||= step.select
    }
    for (let index = 0; index < 8; index += 1) {
      selected ||= stepGesture([hand('open', { x: 0.4, y: 0.5, z: 0 }, palm)], memory, (10 + index) * 40, 0).select
    }
    assert.equal(selected, true)
  }
})

test('a still pinch selects on release, a drag zooms, a hold isolates', () => {
  const memory = createGestureMemory()
  for (let index = 0; index < 8; index += 1) stepGesture([hand('pinch')], memory, index * 40, 0)
  let selected = false
  for (let index = 0; index < 8; index += 1) {
    selected ||= stepGesture([hand('open')], memory, (8 + index) * 40, 0).select
  }
  assert.equal(selected, true)

  const drag = createGestureMemory()
  let zoomed = false
  for (let index = 0; index < 12; index += 1) {
    const origin = { x: 0.48, y: 0.6 - index * 0.012, z: 0 }
    const step = stepGesture([hand('pinch', origin)], drag, index * 40, 0)
    zoomed ||= step.zoom > 0
  }
  const afterDrag = stepGesture([hand('open')], drag, 12 * 40, 0)
  assert.equal(zoomed, true)
  assert.equal(afterDrag.select, false)

  const held = frames(22, () => [hand('pinch')])
  assert.equal(held.some((step) => step.isolate), true)
})

test('spread explodes, a held fist resets once, and a point flick peels or changes structure', () => {
  const spread = frames(12, () => [hand('spread')], undefined, 0.2)
  assert.ok(spread.some((step) => step.explode != null && step.explode > 0))

  const fist = frames(24, () => [hand('fist')])
  assert.equal(fist.filter((step) => step.reset).length, 1)

  const down = createGestureMemory()
  let peel = 0
  for (let index = 0; index < 16; index += 1) {
    const origin = { x: 0.5, y: 0.4 + index * 0.02, z: 0 }
    peel = stepGesture([hand('point', origin)], down, index * 40, 0).peel || peel
  }
  assert.equal(peel, 1)

  const sideways = createGestureMemory()
  let structure = 0
  for (let index = 0; index < 16; index += 1) {
    const origin = { x: 0.62 - index * 0.02, y: 0.5, z: 0 }
    const step = stepGesture([hand('point', origin)], sideways, index * 40, 0)
    if (step.structure) structure = step.structure
  }
  assert.equal(structure, 1)
})

test('circling one finger spins the model without peeling or changing structure', () => {
  const circle = (direction: 1 | -1) =>
    frames(60, (index) => {
      const angle = direction * (index / 24) * Math.PI * 2
      return [hand('point', { x: 0.5 + Math.cos(angle) * 0.08, y: 0.55 + Math.sin(angle) * 0.08, z: 0 })]
    })
  const clockwise = circle(1)
  assert.ok(clockwise.some((step) => step.label === 'Finger spin'))
  assert.ok(clockwise.every((step) => step.peel === 0 && step.structure === 0))
  const turnCw = clockwise.reduce((sum, step) => sum + step.twist, 0)
  const turnCcw = circle(-1).reduce((sum, step) => sum + step.twist, 0)
  assert.ok(Math.abs(turnCw) > 0.5)
  assert.ok(Math.sign(turnCw) === -Math.sign(turnCcw))

  const disabled = frames(60, (index) => {
    const angle = (index / 24) * Math.PI * 2
    return [hand('point', { x: 0.5 + Math.cos(angle) * 0.08, y: 0.55 + Math.sin(angle) * 0.08, z: 0 })]
  }, { enabled: { circle: false } })
  assert.ok(disabled.every((step) => step.twist === 0))
})

test('a still point aims at the fingertip and does not peel', () => {
  const steps = frames(12, () => [hand('point', { x: 0.25, y: 0.4, z: 0 })])
  const aimed = steps.filter((step) => step.aim)
  assert.ok(aimed.length > 0)
  assert.ok(aimed.every((step) => step.peel === 0 && step.structure === 0))
  const tip = poseLandmarks('point', { x: 0.25, y: 0.4, z: 0 })[8]!
  const expected = aimOf(tip)
  const last = aimed.at(-1)!.aim!
  assert.ok(Math.abs(last.x - expected.x) < 0.02)
  assert.ok(Math.abs(last.y - expected.y) < 0.02)
  assert.ok(last.x > aimOf(poseLandmarks('point', { x: 0.7, y: 0.4, z: 0 })[8]!).x)
})

test('one hand can point while the other holds to talk', () => {
  const steps = frames(16, () => [
    hand('shaka', { x: 0.2, y: 0.5, z: 0 }),
    hand('point', { x: 0.75, y: 0.45, z: 0 }),
  ])
  assert.ok(steps.some((step) => step.listen && step.aim))
  assert.ok(steps.every((step) => step.peel === 0 && !step.reset && !step.focus))
})

test('thumb and pinky listens without resetting, peeling, or focusing', () => {
  const shaka = measureHand(poseLandmarks('shaka'), 'Right')
  assert.equal(shaka.extended[0], true)
  assert.equal(shaka.extended[4], true)
  assert.equal(shaka.extended[1], false)
  assert.equal(shaka.thumbUp, false)
  const steps = frames(16, () => [hand('shaka')])
  assert.equal(steps.some((step) => step.listen), true)
  assert.ok(steps.every((step) => !step.reset && step.peel === 0 && step.structure === 0 && !step.labels && !step.focus))
  const muted = frames(16, () => [hand('shaka')], { enabled: { listen: false } })
  assert.ok(muted.every((step) => !step.listen))
})

test('peace, three fingers, OK, and thumbs fire once', () => {
  assert.equal(frames(16, () => [hand('peace')]).some((step) => step.labels), true)
  assert.equal(frames(16, () => [hand('three')]).some((step) => step.cyclePack), true)
  assert.equal(frames(16, () => [hand('ok')]).some((step) => step.details), true)
  assert.equal(frames(16, () => [hand('thumb-up')]).some((step) => step.focus), true)
  assert.equal(frames(16, () => [hand('thumb-down')]).some((step) => step.isolate), true)
  const twice = frames(28, () => [hand('peace')])
  assert.equal(twice.filter((step) => step.labels).length, 1)
})

test('open palm orbits with a dead zone, a clamp, and coasting after release', () => {
  const still = frames(14, (index) => [hand('open', { x: 0.5 + Math.sin(index) * 0.0003, y: 0.55, z: 0 })])
  assert.ok(still.slice(4).every((step) => step.orbitX === 0 && step.orbitY === 0))

  const moving = createGestureMemory()
  let peak = 0
  for (let index = 0; index < 18; index += 1) {
    const step = stepGesture([hand('open', { x: 0.7 - index * 0.03, y: 0.55, z: 0 })], moving, index * 40, 0)
    peak = Math.max(peak, Math.abs(step.orbitX))
  }
  assert.ok(peak > 0)
  assert.ok(peak <= 0.021)

  let coast = 0
  const released = stepGesture([], moving, 18 * 40, 0)
  coast = Math.abs(released.orbitX)
  const later = stepGesture([], moving, 19 * 40, 0)
  assert.ok(coast > 0)
  assert.ok(Math.abs(later.orbitX) < coast)
})

test('two pinching hands zoom and two open hands twist', () => {
  const zoom = createGestureMemory()
  let changed = false
  for (let index = 0; index < 16; index += 1) {
    const gap = index * 0.012
    const step = stepGesture(
      [hand('pinch', { x: 0.45 - gap, y: 0.5, z: 0 }), hand('pinch', { x: 0.55 + gap, y: 0.5, z: 0 }, 0.16, 0.9)],
      zoom,
      index * 40,
      0,
    )
    changed ||= step.zoom > 0
  }
  assert.equal(changed, true)

  const twist = createGestureMemory()
  let turned = false
  for (let index = 0; index < 16; index += 1) {
    const angle = index * 0.08
    const step = stepGesture(
      [
        hand('open', { x: 0.4, y: 0.5, z: 0 }),
        hand('open', { x: 0.4 + Math.cos(angle) * 0.25, y: 0.5 + Math.sin(angle) * 0.25, z: 0 }),
      ],
      twist,
      index * 40,
      0,
    )
    turned ||= step.twist !== 0
  }
  assert.equal(turned, true)
})

test('a palm pushed toward the camera dollies back', () => {
  const steps = frames(16, (index) => [hand('open', { x: 0.5, y: 0.55, z: 0 }, 0.12 + index * 0.012)])
  assert.ok(steps.some((step) => step.dolly > 0))
})

test('low confidence frames do not start a pinch', () => {
  const steps = frames(12, () => [hand('pinch', undefined, undefined, 0.2)])
  assert.ok(steps.every((step) => step.label === 'Low confidence' || step.label === 'No hand'))
  assert.ok(steps.every((step) => !step.select && !step.isolate))
})

test('a disabled peace sign does not toggle labels', () => {
  const steps = frames(16, () => [hand('peace')], { enabled: { peace: false } })
  assert.ok(steps.every((step) => !step.labels))
})

test('an open palm calibrates once', () => {
  const steps = frames(20, () => [hand('open')], { calibrate: true })
  const hits = steps.filter((step) => step.calibration)
  assert.equal(hits.length, 1)
  assert.ok((hits[0]?.calibration?.palm ?? 0) > 0)
})

test('the support hand gives commands while the main hand orbits', () => {
  const memory = createGestureMemory()
  const steps = []
  for (let index = 0; index < 24; index += 1) {
    steps.push(
      stepGesture(
        [hand('open', { x: 0.3 - index * 0.01, y: 0.55, z: 0 }), hand('peace', { x: 0.75, y: 0.5, z: 0 })],
        memory,
        index * 40,
        0,
      ),
    )
  }
  assert.equal(steps.filter((step) => step.labels).length, 1)
  assert.ok(steps.some((step) => step.orbitX !== 0))
  assert.ok(steps.every((step) => step.hands === 2))

  const thumbs = frames(20, () => [hand('open', { x: 0.3, y: 0.55, z: 0 }), hand('thumb-up', { x: 0.75, y: 0.5, z: 0 })])
  assert.equal(thumbs.filter((step) => step.focus).length, 1)
  const muted = frames(20, () => [hand('open', { x: 0.3, y: 0.55, z: 0 }), hand('ok', { x: 0.75, y: 0.5, z: 0 })], {
    enabled: { ok: false },
  })
  assert.ok(muted.every((step) => !step.details))
})

test('pulling two open hands apart explodes the model, pushing them together closes it', () => {
  const memory = createGestureMemory()
  let last = 0
  for (let index = 0; index < 16; index += 1) {
    const gap = index * 0.02
    const step = stepGesture(
      [hand('open', { x: 0.4 - gap, y: 0.5, z: 0 }), hand('open', { x: 0.6 + gap, y: 0.5, z: 0 })],
      memory,
      index * 40,
      0.2,
    )
    if (step.explode != null) last = step.explode
    assert.equal(step.twist, 0)
  }
  assert.ok(last > 0.5)
  const peak = last
  for (let index = 15; index >= 0; index -= 1) {
    const gap = index * 0.02
    const step = stepGesture(
      [hand('open', { x: 0.4 - gap, y: 0.5, z: 0 }), hand('open', { x: 0.6 + gap, y: 0.5, z: 0 })],
      memory,
      (32 - index) * 40,
      0.2,
    )
    if (step.explode != null) last = step.explode
  }
  assert.ok(last < peak - 0.25)
  const off = frames(16, (index) => [
    hand('open', { x: 0.4 - index * 0.02, y: 0.5, z: 0 }),
    hand('open', { x: 0.6 + index * 0.02, y: 0.5, z: 0 }),
  ], { enabled: { 'two-explode': false } })
  assert.ok(off.every((step) => step.explode == null))
})
