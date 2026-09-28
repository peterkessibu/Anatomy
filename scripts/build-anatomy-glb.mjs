import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const catalog = [
  ...JSON.parse(readFileSync(resolve(root, 'src/data/catalog.json'), 'utf8')),
  ...JSON.parse(readFileSync(resolve(root, 'src/data/coverings.json'), 'utf8')),
]
const SKIN = [0.86, 0.68, 0.56]
const FASCIA = [0.74, 0.58, 0.56]

const BONE = [0.93, 0.86, 0.74]
const MUSCLE = [0.78, 0.36, 0.38]
const ORGAN = {
  brain: [0.86, 0.7, 0.73],
  heart: [0.72, 0.16, 0.22],
  lung_left: [0.9, 0.66, 0.7],
  lung_right: [0.86, 0.6, 0.66],
  liver: [0.56, 0.24, 0.2],
  stomach: [0.84, 0.55, 0.46],
  spleen: [0.55, 0.18, 0.32],
  kidney_left: [0.64, 0.3, 0.32],
  kidney_right: [0.6, 0.28, 0.3],
  small_intestine: [0.8, 0.48, 0.42],
}

function add(a, b) {
  return a.map((v, i) => v + b[i])
}
function sub(a, b) {
  return a.map((v, i) => v - b[i])
}
function lerp(a, b, t) {
  return a.map((v, i) => v + (b[i] - v) * t)
}
function mag(a) {
  return Math.hypot(a[0], a[1], a[2])
}
function scale(a, s) {
  return a.map((v) => v * s)
}
function mirror(p) {
  return [-p[0], p[1], p[2]]
}

function quatFromToY(dir) {
  const length = mag(dir) || 1
  const y = [dir[0] / length, dir[1] / length, dir[2] / length]
  const dot = Math.max(-1, Math.min(1, y[1]))
  if (dot > 0.9999) return [0, 0, 0, 1]
  if (dot < -0.9999) return [1, 0, 0, 0]
  const axis = [y[2], 0, -y[0]]
  const axisLen = Math.hypot(axis[0], axis[1], axis[2]) || 1
  const angle = Math.acos(dot)
  const s = Math.sin(angle / 2)
  return [(axis[0] / axisLen) * s, (axis[1] / axisLen) * s, (axis[2] / axisLen) * s, Math.cos(angle / 2)]
}

function srgbToLinear(channel) {
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
}

function pushVert(positions, normals, x, y, z, nx, ny, nz) {
  positions.push(x, y, z)
  normals.push(nx, ny, nz)
}

function sphereGeometry(segsW, segsH, frontCut) {
  const positions = []
  const normals = []
  const indices = []
  const grid = []
  for (let y = 0; y <= segsH; y += 1) {
    const phi = (y / segsH) * Math.PI
    const row = []
    for (let x = 0; x <= segsW; x += 1) {
      const theta = (x / segsW) * Math.PI * 2
      const nx = Math.sin(phi) * Math.cos(theta)
      const ny = Math.cos(phi)
      const nz = Math.sin(phi) * Math.sin(theta)
      pushVert(positions, normals, nx, ny, nz, nx, ny, nz)
      row.push(positions.length / 3 - 1)
    }
    grid.push(row)
  }
  for (let y = 0; y < segsH; y += 1) {
    for (let x = 0; x < segsW; x += 1) {
      const a = grid[y][x]
      const b = grid[y + 1][x]
      const c = grid[y][x + 1]
      const d = grid[y + 1][x + 1]
      for (const tri of [
        [a, b, d],
        [a, d, c],
      ]) {
        if (frontCut != null) {
          const cz =
            (positions[tri[0] * 3 + 2] + positions[tri[1] * 3 + 2] + positions[tri[2] * 3 + 2]) / 3
          if (cz > frontCut) continue
        }
        indices.push(tri[0], tri[1], tri[2])
      }
    }
  }
  return { positions, normals, indices }
}

function capsuleGeometry(radius, length, segs, lat) {
  const cylindrical = Math.max(length - 2 * radius, 0.0001)
  const positions = []
  const normals = []
  const indices = []
  const rings = []

  function ring(y, rad, ny) {
    const hy = Math.sqrt(Math.max(0, 1 - ny * ny))
    const idxs = []
    for (let i = 0; i <= segs; i += 1) {
      const theta = (i / segs) * Math.PI * 2
      const c = Math.cos(theta)
      const s = Math.sin(theta)
      pushVert(positions, normals, c * rad, y, s * rad, c * hy, ny, s * hy)
      idxs.push(positions.length / 3 - 1)
    }
    rings.push(idxs)
  }

  for (let i = 0; i <= lat; i += 1) {
    const phi = Math.PI - (i / lat) * (Math.PI / 2)
    const ny = Math.cos(phi)
    ring(-cylindrical / 2 + ny * radius, Math.sin(phi) * radius, ny)
  }
  ring(cylindrical / 2, radius, 0)
  for (let i = 1; i <= lat; i += 1) {
    const phi = Math.PI / 2 - (i / lat) * (Math.PI / 2)
    const ny = Math.cos(phi)
    ring(cylindrical / 2 + ny * radius, Math.sin(phi) * radius, ny)
  }

  for (let r = 0; r < rings.length - 1; r += 1) {
    for (let i = 0; i < segs; i += 1) {
      const a = rings[r][i]
      const b = rings[r + 1][i]
      const c = rings[r][i + 1]
      const d = rings[r + 1][i + 1]
      indices.push(a, b, d, a, d, c)
    }
  }
  return { positions, normals, indices }
}

function cylinderGeometry(radius, height, segs) {
  const positions = []
  const normals = []
  const indices = []
  const half = height / 2
  const rings = []
  for (const y of [-half, half]) {
    const idxs = []
    for (let i = 0; i <= segs; i += 1) {
      const theta = (i / segs) * Math.PI * 2
      const c = Math.cos(theta)
      const s = Math.sin(theta)
      pushVert(positions, normals, c * radius, y, s * radius, c, 0, s)
      idxs.push(positions.length / 3 - 1)
    }
    rings.push(idxs)
  }
  for (let i = 0; i < segs; i += 1) {
    const a = rings[0][i]
    const b = rings[1][i]
    const c = rings[0][i + 1]
    const d = rings[1][i + 1]
    indices.push(a, b, d, a, d, c)
  }
  const bottomCenter = positions.length / 3
  pushVert(positions, normals, 0, -half, 0, 0, -1, 0)
  const topCenter = positions.length / 3
  pushVert(positions, normals, 0, half, 0, 0, 1, 0)
  for (let i = 0; i < segs; i += 1) {
    const theta0 = (i / segs) * Math.PI * 2
    const theta1 = ((i + 1) / segs) * Math.PI * 2
    const corners = [theta0, theta1].map((theta) => {
      const c = Math.cos(theta)
      const s = Math.sin(theta)
      return { c, s }
    })
    const b0 = positions.length / 3
    pushVert(positions, normals, corners[0].c * radius, -half, corners[0].s * radius, 0, -1, 0)
    const b1 = positions.length / 3
    pushVert(positions, normals, corners[1].c * radius, -half, corners[1].s * radius, 0, -1, 0)
    indices.push(bottomCenter, b1, b0)
    const t0 = positions.length / 3
    pushVert(positions, normals, corners[0].c * radius, half, corners[0].s * radius, 0, 1, 0)
    const t1 = positions.length / 3
    pushVert(positions, normals, corners[1].c * radius, half, corners[1].s * radius, 0, 1, 0)
    indices.push(topCenter, t0, t1)
  }
  return { positions, normals, indices }
}

function boxGeometry(w, h, d) {
  const x = w / 2
  const y = h / 2
  const z = d / 2
  const faces = [
    { n: [0, 0, 1], v: [[-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]] },
    { n: [0, 0, -1], v: [[x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z]] },
    { n: [1, 0, 0], v: [[x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z]] },
    { n: [-1, 0, 0], v: [[-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z]] },
    { n: [0, 1, 0], v: [[-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]] },
    { n: [0, -1, 0], v: [[-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z]] },
  ]
  const positions = []
  const normals = []
  const indices = []
  for (const face of faces) {
    const base = positions.length / 3
    for (const v of face.v) pushVert(positions, normals, v[0], v[1], v[2], face.n[0], face.n[1], face.n[2])
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }
  return { positions, normals, indices }
}

const right = {
  shoulder: [-0.22, 1.42, 0.02],
  elbow: [-0.29, 1.12, 0.07],
  wrist: [-0.33, 0.86, 0.09],
  hip: [-0.095, 0.9, 0],
  knee: [-0.105, 0.48, 0.03],
  ankle: [-0.1, 0.09, 0.02],
}
const left = Object.fromEntries(Object.entries(right).map(([key, value]) => [key, mirror(value)]))

function segment(id, a, b, radius, color) {
  const delta = sub(b, a)
  const length = mag(delta)
  const safeRadius = Math.min(radius, length * 0.42)
  return {
    id,
    geometry: { kind: 'capsule', radius: safeRadius, length },
    translation: lerp(a, b, 0.5),
    rotation: quatFromToY(delta),
    scale: [1, 1, 1],
    color,
    opacity: 1,
  }
}

function ellipsoid(id, translation, scaleVec, color, frontCut = null) {
  return {
    id,
    geometry: { kind: 'sphere', frontCut },
    translation,
    rotation: [0, 0, 0, 1],
    scale: scaleVec,
    color,
    opacity: 1,
  }
}

function sideParts(side, sign) {
  const lateral = [sign * 0.022, 0, 0]
  const medial = [sign * -0.014, 0, 0.006]
  const shoulder = side.shoulder
  const elbow = side.elbow
  const wrist = side.wrist
  const hip = side.hip
  const knee = side.knee
  const ankle = side.ankle
  const prefix = sign < 0 ? 'right' : 'left'
  return [
    segment(`clavicle_${prefix}`, [sign * 0.03, 1.4, 0.06], add(shoulder, [0, 0.02, 0.01]), 0.014, BONE),
    segment(`humerus_${prefix}`, shoulder, elbow, 0.03, BONE),
    segment(`radius_${prefix}`, add(elbow, lateral), add(wrist, lateral), 0.014, BONE),
    segment(`ulna_${prefix}`, add(elbow, medial), add(wrist, scale(medial, 0.6)), 0.014, BONE),
    segment(`femur_${prefix}`, hip, knee, 0.034, BONE),
    segment(
      `tibia_${prefix}`,
      add(knee, [sign * 0.01, -0.02, 0.01]),
      add(ankle, [sign * 0.008, 0, 0.012]),
      0.022,
      BONE,
    ),
    segment(
      `fibula_${prefix}`,
      add(knee, [sign * 0.03, -0.08, -0.012]),
      add(ankle, [sign * 0.028, 0.01, -0.008]),
      0.011,
      BONE,
    ),
    ellipsoid(`patella_${prefix}`, add(knee, [0, 0.01, 0.05]), [0.028, 0.032, 0.018], BONE),
    ellipsoid(`deltoid_${prefix}`, add(shoulder, [sign * 0.012, 0.03, 0.02]), [0.058, 0.058, 0.05], MUSCLE),
    segment(
      `biceps_${prefix}`,
      add(lerp(shoulder, elbow, 0.22), [0, 0, 0.04]),
      add(lerp(shoulder, elbow, 0.78), [0, 0, 0.045]),
      0.026,
      MUSCLE,
    ),
    segment(
      `quadriceps_${prefix}`,
      add(lerp(hip, knee, 0.12), [sign * 0.01, 0, 0.045]),
      add(lerp(hip, knee, 0.82), [0, 0, 0.05]),
      0.04,
      MUSCLE,
    ),
    segment(
      `gastrocnemius_${prefix}`,
      add(lerp(knee, ankle, 0.12), [0, 0, -0.04]),
      add(lerp(knee, ankle, 0.72), [0, 0, -0.035]),
      0.032,
      [0.7, 0.32, 0.36],
    ),
    { ...segment(`skin_arm_${prefix}`, shoulder, wrist, 0.058, SKIN), opacity: 0.34 },
    { ...segment(`fascia_arm_${prefix}`, shoulder, wrist, 0.046, FASCIA), opacity: 0.42 },
    { ...segment(`skin_leg_${prefix}`, hip, ankle, 0.068, SKIN), opacity: 0.34 },
    { ...segment(`fascia_leg_${prefix}`, hip, ankle, 0.052, FASCIA), opacity: 0.42 },
  ]
}

const parts = [
  ellipsoid('skull', [0, 1.65, 0], [0.112, 0.134, 0.12], BONE, 0.08),
  ellipsoid('brain', [0, 1.66, -0.01], [0.074, 0.068, 0.072], ORGAN.brain),
  ellipsoid('mandible', [0, 1.518, 0.055], [0.074, 0.03, 0.048], BONE),
  segment('cervical_spine', [0, 1.5, -0.02], [0, 1.36, -0.012], 0.03, BONE),
  {
    id: 'sternum',
    geometry: { kind: 'box', size: [0.042, 0.18, 0.022] },
    translation: [0, 1.27, 0.112],
    rotation: [0, 0, 0, 1],
    scale: [1, 1, 1],
    color: BONE,
  },
  ellipsoid('ribcage', [0, 1.22, 0.005], [0.18, 0.23, 0.13], BONE, 0.02),
  ellipsoid('pelvis', [0, 0.95, 0], [0.165, 0.105, 0.12], BONE, 0.55),
  ellipsoid('pectoralis_major', [0, 1.33, 0.125], [0.155, 0.05, 0.032], MUSCLE),
  ellipsoid('rectus_abdominis', [0, 1.08, 0.12], [0.062, 0.12, 0.026], MUSCLE),
  ellipsoid('heart', [0.03, 1.24, 0.075], [0.052, 0.064, 0.048], ORGAN.heart),
  ellipsoid('lung_right', [-0.09, 1.27, 0.03], [0.072, 0.11, 0.058], ORGAN.lung_right),
  ellipsoid('lung_left', [0.098, 1.285, 0.035], [0.06, 0.098, 0.05], ORGAN.lung_left),
  ellipsoid('liver', [-0.055, 1.05, 0.055], [0.11, 0.068, 0.078], ORGAN.liver),
  ellipsoid('stomach', [0.06, 1.055, 0.07], [0.058, 0.072, 0.05], ORGAN.stomach),
  ellipsoid('spleen', [0.13, 1.12, -0.005], [0.03, 0.05, 0.028], ORGAN.spleen),
  ellipsoid('kidney_right', [-0.078, 1.02, -0.05], [0.03, 0.046, 0.022], ORGAN.kidney_right),
  ellipsoid('kidney_left', [0.082, 1.035, -0.045], [0.03, 0.048, 0.022], ORGAN.kidney_left),
  ellipsoid('small_intestine', [0.01, 0.9, 0.06], [0.095, 0.058, 0.062], ORGAN.small_intestine),
  ...sideParts(right, -1),
  ...sideParts(left, 1),
  { ...ellipsoid('skin_head', [0, 1.64, 0.02], [0.145, 0.168, 0.155], SKIN), opacity: 0.3 },
  { ...ellipsoid('fascia_head', [0, 1.645, 0.01], [0.128, 0.15, 0.138], FASCIA), opacity: 0.38 },
  { ...ellipsoid('skin_torso', [0, 1.16, 0.04], [0.24, 0.4, 0.19], SKIN), opacity: 0.28 },
  { ...ellipsoid('fascia_torso', [0, 1.16, 0.03], [0.21, 0.36, 0.16], FASCIA), opacity: 0.36 },
  {
    id: 'pedestal',
    geometry: { kind: 'cylinder', radius: 0.46, height: 0.045 },
    translation: [0, 0.022, 0],
    rotation: [0, 0, 0, 1],
    scale: [1, 1, 1],
    color: [0.16, 0.19, 0.22],
  },
]

const catalogIds = new Set(catalog.map((entry) => entry.id))
const partIds = parts.map((part) => part.id).filter((id) => id !== 'pedestal')
const missing = [...catalogIds].filter((id) => !partIds.includes(id))
const extra = partIds.filter((id) => !catalogIds.has(id))
if (missing.length || extra.length) {
  throw new Error(`Catalog/mesh mismatch. Missing: ${missing.join(', ') || 'none'}. Extra: ${extra.join(', ') || 'none'}.`)
}
for (const entry of catalog) {
  for (const neighbor of entry.neighbors) {
    if (!catalogIds.has(neighbor)) throw new Error(`${entry.id} neighbor missing: ${neighbor}`)
  }
  if (!Array.isArray(entry.explode) || entry.explode.length !== 3) {
    throw new Error(`${entry.id} needs an explode vector`)
  }
}

let binChunks = []
let byteOffset = 0
let bufferViews = []
let accessors = []

function align(size) {
  const pad = (size - (byteOffset % size)) % size
  if (pad) {
    binChunks.push(Buffer.alloc(pad))
    byteOffset += pad
  }
}

function addBuffer(data, target) {
  align(4)
  const viewIndex = bufferViews.length
  bufferViews.push({
    buffer: 0,
    byteOffset,
    byteLength: data.length,
    target,
  })
  binChunks.push(data)
  byteOffset += data.length
  return viewIndex
}

function f32(values) {
  const data = Buffer.alloc(values.length * 4)
  for (let i = 0; i < values.length; i += 1) data.writeFloatLE(values[i], i * 4)
  return addBuffer(data, 34962)
}

function u16(values) {
  const data = Buffer.alloc(values.length * 2)
  for (let i = 0; i < values.length; i += 1) data.writeUInt16LE(values[i], i * 2)
  return addBuffer(data, 34963)
}

let geometryCache = new Map()

function geometryKey(geometry) {
  return JSON.stringify(geometry)
}

function buildGeometry(geometry) {
  if (geometry.kind === 'sphere') return sphereGeometry(28, 20, geometry.frontCut)
  if (geometry.kind === 'capsule') return capsuleGeometry(geometry.radius, geometry.length, 18, 8)
  if (geometry.kind === 'cylinder') return cylinderGeometry(geometry.radius, geometry.height, 40)
  if (geometry.kind === 'box') return boxGeometry(geometry.size[0], geometry.size[1], geometry.size[2])
  throw new Error(`Unknown geometry ${geometry.kind}`)
}

function accessorForGeometry(geometry) {
  const key = geometryKey(geometry)
  if (geometryCache.has(key)) return geometryCache.get(key)
  const { positions, normals, indices } = buildGeometry(geometry)
  if (indices.length === 0) throw new Error('Empty geometry')
  let min = [Infinity, Infinity, Infinity]
  let max = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < positions.length; i += 3) {
    min = min.map((value, axis) => Math.min(value, positions[i + axis]))
    max = max.map((value, axis) => Math.max(value, positions[i + axis]))
  }
  const positionView = f32(positions)
  const normalView = f32(normals)
  const indexView = u16(indices)
  const positionAccessor = accessors.length
  accessors.push({
    bufferView: positionView,
    componentType: 5126,
    count: positions.length / 3,
    type: 'VEC3',
    min,
    max,
  })
  const normalAccessor = accessors.length
  accessors.push({
    bufferView: normalView,
    componentType: 5126,
    count: normals.length / 3,
    type: 'VEC3',
  })
  const indexAccessor = accessors.length
  accessors.push({
    bufferView: indexView,
    componentType: 5123,
    count: indices.length,
    type: 'SCALAR',
  })
  const record = { positionAccessor, normalAccessor, indexAccessor }
  geometryCache.set(key, record)
  return record
}

let materials = []
let materialIndex = new Map()
function materialFor(color, opacity = 1) {
  const factor = [...color.map((channel) => srgbToLinear(channel)), opacity]
  const key = factor.map((value) => value.toFixed(5)).join(',')
  if (materialIndex.has(key)) return materialIndex.get(key)
  const index = materials.length
  const material = {
    doubleSided: true,
    pbrMetallicRoughness: {
      baseColorFactor: factor,
      metallicFactor: 0.02,
      roughnessFactor: 0.72,
    },
  }
  if (opacity < 0.99) material.alphaMode = 'BLEND'
  materials.push(material)
  materialIndex.set(key, index)
  return index
}

function emitGlb(partList, outPath) {
  binChunks = []
  byteOffset = 0
  bufferViews = []
  accessors = []
  materials = []
  materialIndex = new Map()
  geometryCache = new Map()
  const meshes = []
  const nodes = [{ name: 'schematic_mannequin', children: [] }]

for (const part of partList) {
  const geom = accessorForGeometry(part.geometry)
  const meshIndex = meshes.length
  meshes.push({
    name: part.id,
    primitives: [
      {
        attributes: { POSITION: geom.positionAccessor, NORMAL: geom.normalAccessor },
        indices: geom.indexAccessor,
        material: materialFor(part.color, part.opacity ?? 1),
      },
    ],
  })
  const node = {
    name: part.id,
    mesh: meshIndex,
    translation: part.translation,
  }
  const identity = part.rotation.every((value, index) => Math.abs(value - (index === 3 ? 1 : 0)) < 1e-6)
  if (!identity) node.rotation = part.rotation
  const unitScale = part.scale.every((value) => Math.abs(value - 1) < 1e-6)
  if (!unitScale) node.scale = part.scale
  nodes[0].children.push(nodes.length)
  nodes.push(node)
}

const json = {
  asset: {
    version: '2.0',
    generator: 'anatomy-lab-schematic',
    copyright: 'Original schematic teaching model. CC0 1.0.',
  },
  scene: 0,
  scenes: [{ name: 'AnatomyLab', nodes: [0] }],
  nodes,
  meshes,
  materials,
  accessors,
  bufferViews,
  buffers: [{ byteLength: byteOffset }],
}

let jsonBuffer = Buffer.from(JSON.stringify(json))
const jsonPad = (4 - (jsonBuffer.length % 4)) % 4
if (jsonPad) jsonBuffer = Buffer.concat([jsonBuffer, Buffer.alloc(jsonPad, 0x20)])
const bin = Buffer.concat(binChunks)
const binPad = (4 - (bin.length % 4)) % 4
const binPadded = binPad ? Buffer.concat([bin, Buffer.alloc(binPad)]) : bin
const total = 12 + 8 + jsonBuffer.length + 8 + binPadded.length
const header = Buffer.alloc(12)
header.writeUInt32LE(0x46546c67, 0)
header.writeUInt32LE(2, 4)
header.writeUInt32LE(total, 8)
const jsonHeader = Buffer.alloc(8)
jsonHeader.writeUInt32LE(jsonBuffer.length, 0)
jsonHeader.writeUInt32LE(0x4e4f534a, 4)
const binHeader = Buffer.alloc(8)
binHeader.writeUInt32LE(binPadded.length, 0)
binHeader.writeUInt32LE(0x004e4942, 4)

mkdirSync(dirname(outPath), { recursive: true })
writeFileSync(outPath, Buffer.concat([header, jsonHeader, jsonBuffer, binHeader, binPadded]))
console.log(`Wrote ${outPath} (${total} bytes, ${partList.filter((part) => part.id !== 'pedestal').length} named structures)`)
}

emitGlb(parts, resolve(root, 'public/models/schematic-anatomy.glb'))
const upperLimbIds = new Set([
  'clavicle_left',
  'clavicle_right',
  'humerus_left',
  'humerus_right',
  'radius_left',
  'radius_right',
  'ulna_left',
  'ulna_right',
  'deltoid_left',
  'deltoid_right',
  'biceps_left',
  'biceps_right',
  'skin_arm_left',
  'skin_arm_right',
  'fascia_arm_left',
  'fascia_arm_right',
  'pedestal',
])
emitGlb(
  parts.filter((part) => upperLimbIds.has(part.id)),
  resolve(root, 'public/models/upper-limb.glb'),
)
