import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

export const BONE = [0.93, 0.86, 0.74]
export const MUSCLE = [0.78, 0.36, 0.38]
export const SKIN = [0.91, 0.74, 0.64]
export const FASCIA = [0.74, 0.66, 0.58]
export const ARTERY = [0.74, 0.18, 0.2]
export const VEIN = [0.28, 0.36, 0.62]
export const NERVE = [0.86, 0.78, 0.32]
export const LYMPH = [0.78, 0.74, 0.38]

export function add(a, b) {
  return a.map((v, i) => v + b[i])
}
export function sub(a, b) {
  return a.map((v, i) => v - b[i])
}
export function lerp(a, b, t) {
  return a.map((v, i) => v + (b[i] - v) * t)
}
export function mag(a) {
  return Math.hypot(a[0], a[1], a[2])
}
export function scale(a, s) {
  return a.map((v) => v * s)
}
export function mirror(p) {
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
          const cz = (positions[tri[0] * 3 + 2] + positions[tri[1] * 3 + 2] + positions[tri[2] * 3 + 2]) / 3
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
    { n: [0, -1, 0], v: [[-x, -y, -z], [x, -y, -z], [-x, -y, z], [x, -y, z]] },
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

export function segment(id, a, b, radius, color, opacity = 1) {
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
    opacity,
  }
}

export function ellipsoid(id, translation, scaleVec, color, frontCut = null, opacity = 1) {
  return {
    id,
    geometry: { kind: 'sphere', frontCut },
    translation,
    rotation: [0, 0, 0, 1],
    scale: scaleVec,
    color,
    opacity,
  }
}

export function boxPart(id, translation, size, color, opacity = 1) {
  return {
    id,
    geometry: { kind: 'box', size },
    translation,
    rotation: [0, 0, 0, 1],
    scale: [1, 1, 1],
    color,
    opacity,
  }
}

export function pedestal(translation = [0, 0.022, 0], radius = 0.46) {
  return {
    id: 'pedestal',
    geometry: { kind: 'cylinder', radius, height: 0.045 },
    translation,
    rotation: [0, 0, 0, 1],
    scale: [1, 1, 1],
    color: [0.16, 0.19, 0.22],
    opacity: 1,
  }
}

function buildGeometry(geometry) {
  if (geometry.kind === 'sphere') return sphereGeometry(28, 20, geometry.frontCut)
  if (geometry.kind === 'capsule') return capsuleGeometry(geometry.radius, geometry.length, 18, 8)
  if (geometry.kind === 'cylinder') return cylinderGeometry(geometry.radius, geometry.height, 40)
  if (geometry.kind === 'box') return boxGeometry(geometry.size[0], geometry.size[1], geometry.size[2])
  throw new Error(`Unknown geometry ${geometry.kind}`)
}

export function writeSchematic(parts, outPath, rootName = 'schematic') {
  const binChunks = []
  let byteOffset = 0
  const bufferViews = []
  const accessors = []
  const geometryCache = new Map()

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
    bufferViews.push({ buffer: 0, byteOffset, byteLength: data.length, target })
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

  function accessorForGeometry(geometry) {
    const key = JSON.stringify(geometry)
    if (geometryCache.has(key)) return geometryCache.get(key)
    const { positions, normals, indices } = buildGeometry(geometry)
    if (indices.length === 0) throw new Error('Empty geometry')
    if (positions.length / 3 > 65535) throw new Error('Geometry exceeds 65535 vertices')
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
    accessors.push({ bufferView: normalView, componentType: 5126, count: normals.length / 3, type: 'VEC3' })
    const indexAccessor = accessors.length
    accessors.push({ bufferView: indexView, componentType: 5123, count: indices.length, type: 'SCALAR' })
    const record = { positionAccessor, normalAccessor, indexAccessor }
    geometryCache.set(key, record)
    return record
  }

  const materials = []
  const materialIndex = new Map()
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
        roughnessFactor: opacity < 0.999 ? 0.45 : 0.62,
      },
    }
    if (opacity < 0.999) material.alphaMode = 'BLEND'
    materials.push(material)
    materialIndex.set(key, index)
    return index
  }

  const meshes = []
  const nodes = [{ name: rootName, children: [] }]
  for (const part of parts) {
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
    const node = { name: part.id, mesh: meshIndex, translation: part.translation }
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
    scenes: [{ name: rootName, nodes: [0] }],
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
  const named = parts.filter((part) => part.id !== 'pedestal').length
  console.log(`Wrote ${outPath} (${total} bytes, ${named} named structures)`)
}
