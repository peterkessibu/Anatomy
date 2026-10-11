/**
 * Female pelvic organs from the Human Reference Atlas united-female v1.5 set
 * (CC BY 4.0), registered onto the overview skeleton by shared pelvic bones.
 *
 * Landmarks are the anterior superior iliac spines, iliac crests, ischial
 * tuberosities, pubic tubercles, sacral promontory, and coccygeal apex.
 * A single similarity (scale, rotation, translation) maps the female pelvis
 * onto this skeleton. The uterus is the anterior and posterior walls plus the
 * cervix. The uterine tubes are their own ampulla, isthmus, infundibulum, and
 * fimbria. Overlapping corpus fragments are left out.
 *
 *   node scripts/build-female-pelvis.mjs
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { Document, NodeIO } from '@gltf-transform/core'
import { KHRDracoMeshCompression } from '@gltf-transform/extensions'
import { draco, prune } from '@gltf-transform/functions'
import draco3d from 'draco3dgltf'

const root = resolve(import.meta.dirname, '..')
const SOURCE_URL = 'https://cdn.humanatlas.io/digital-objects/ref-organ/united-female/v1.5/assets/3d-vh-f-united.glb'
const CACHE = '/tmp/hra/3d-vh-f-united.glb'

const ORGANS = [
  {
    name: 'Uterus',
    color: [0.75, 0.42, 0.46, 1],
    nodes: ['VH_F_anterior_wall_of_uterus', 'VH_F_posterior_wall_of_uterus', 'VH_F_cervix'],
  },
  {
    name: 'Vagina',
    color: [0.7, 0.4, 0.46, 1],
    nodes: ['VH_F_vagina'],
  },
  { name: 'Left ovary', color: [0.86, 0.72, 0.52, 1], nodes: ['VH_F_left_ovary'] },
  { name: 'Right ovary', color: [0.84, 0.7, 0.5, 1], nodes: ['VH_F_right_ovary'] },
  {
    name: 'Left uterine tube',
    color: [0.82, 0.58, 0.54, 1],
    nodes: [
      'VH_F_ampulla_of_uterine_tube_L',
      'VH_F_isthmus_of_fallopian_tube_L',
      'VH_F_uterine_tube_infundibulum_L',
      'VH_F_fibria_of_uterine_tube_L',
    ],
  },
  {
    name: 'Right uterine tube',
    color: [0.8, 0.56, 0.52, 1],
    nodes: [
      'VH_F_ampulla_of_uterine_tube_R',
      'VH_F_isthmus_of_fallopian_tube_R',
      'VH_F_uterine_tube_infundibulum_R',
      'VH_F_fibria_of_uterine_tube_R',
    ],
  },
  {
    name: 'Urinary bladder',
    color: [0.86, 0.72, 0.48, 1],
    nodes: ['VH_F_fundus_of_urinary_bladder_base', 'VH_F_fundus_of_urinary_bladder_dome'],
  },
]

async function sourcePath() {
  if (existsSync(CACHE)) return CACHE
  mkdirSync('/tmp/hra', { recursive: true })
  const response = await fetch(SOURCE_URL)
  if (!response.ok) throw new Error(`Could not download united female model (${response.status})`)
  const bytes = Buffer.from(await response.arrayBuffer())
  const { writeFileSync } = await import('node:fs')
  writeFileSync(CACHE, bytes)
  return CACHE
}

function worldPoints(node, step = 1) {
  const mesh = node.getMesh()
  if (!mesh) return []
  const wm = node.getWorldMatrix()
  const points = []
  for (const primitive of mesh.listPrimitives()) {
    const position = primitive.getAttribute('POSITION')
    if (!position) continue
    const array = position.getArray()
    for (let index = 0; index < array.length; index += 3 * step) {
      const x = array[index]
      const y = array[index + 1]
      const z = array[index + 2]
      points.push([
        wm[0] * x + wm[4] * y + wm[8] * z + wm[12],
        wm[1] * x + wm[5] * y + wm[9] * z + wm[13],
        wm[2] * x + wm[6] * y + wm[10] * z + wm[14],
      ])
    }
  }
  return points
}

function axisPercentile(points, axis, percentile) {
  const values = points.map((point) => point[axis]).sort((a, b) => a - b)
  const index = Math.min(values.length - 1, Math.max(0, Math.floor((values.length - 1) * percentile)))
  return values[index]
}

function best(points, accept, score) {
  let chosen = null
  let chosenScore = -Infinity
  for (const point of points) {
    if (accept && !accept(point)) continue
    const value = score(point)
    if (value > chosenScore) {
      chosenScore = value
      chosen = point
    }
  }
  if (!chosen) throw new Error('Landmark filter matched no vertices')
  return chosen
}

function landmarks(hipRight, hipLeft, sacrum, coccyx) {
  return [
    best(hipRight, (point) => point[1] > axisPercentile(hipRight, 1, 0.72) && point[0] < axisPercentile(hipRight, 0, 0.45), (point) => point[2] + 0.15 * point[1]),
    best(hipLeft, (point) => point[1] > axisPercentile(hipLeft, 1, 0.72) && point[0] > axisPercentile(hipLeft, 0, 0.55), (point) => point[2] + 0.15 * point[1]),
    best(hipRight, null, (point) => point[1] - 0.05 * Math.abs(point[0])),
    best(hipLeft, null, (point) => point[1] - 0.05 * Math.abs(point[0])),
    best(hipRight, (point) => point[2] < axisPercentile(hipRight, 2, 0.45), (point) => -point[1]),
    best(hipLeft, (point) => point[2] < axisPercentile(hipLeft, 2, 0.45), (point) => -point[1]),
    best(
      hipRight,
      (point) => point[1] < axisPercentile(hipRight, 1, 0.42) && Math.abs(point[0]) < Math.abs(axisPercentile(hipRight, 0, 0.75)),
      (point) => point[2] - 0.2 * Math.abs(point[0]),
    ),
    best(
      hipLeft,
      (point) => point[1] < axisPercentile(hipLeft, 1, 0.42) && Math.abs(point[0]) < Math.abs(axisPercentile(hipLeft, 0, 0.25)),
      (point) => point[2] - 0.2 * Math.abs(point[0]),
    ),
    best(sacrum, (point) => point[1] > axisPercentile(sacrum, 1, 0.82), (point) => point[2]),
    best(coccyx, null, (point) => -point[1]),
  ]
}

function det3(matrix) {
  return (
    matrix[0][0] * (matrix[1][1] * matrix[2][2] - matrix[1][2] * matrix[2][1]) -
    matrix[0][1] * (matrix[1][0] * matrix[2][2] - matrix[1][2] * matrix[2][0]) +
    matrix[0][2] * (matrix[1][0] * matrix[2][1] - matrix[1][1] * matrix[2][0])
  )
}

function transpose(matrix) {
  return [
    [matrix[0][0], matrix[1][0], matrix[2][0]],
    [matrix[0][1], matrix[1][1], matrix[2][1]],
    [matrix[0][2], matrix[1][2], matrix[2][2]],
  ]
}

function multiply(left, right) {
  const out = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ]
  for (let row = 0; row < 3; row += 1) {
    for (let column = 0; column < 3; column += 1) {
      for (let k = 0; k < 3; k += 1) out[row][column] += left[row][k] * right[k][column]
    }
  }
  return out
}

function multiplyVector(matrix, vector) {
  return [
    matrix[0][0] * vector[0] + matrix[0][1] * vector[1] + matrix[0][2] * vector[2],
    matrix[1][0] * vector[0] + matrix[1][1] * vector[1] + matrix[1][2] * vector[2],
    matrix[2][0] * vector[0] + matrix[2][1] * vector[1] + matrix[2][2] * vector[2],
  ]
}

function jacobiEigen(source) {
  const matrix = source.map((row) => row.slice())
  let vectors = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ]
  for (let iteration = 0; iteration < 40; iteration += 1) {
    let p = 0
    let q = 1
    let max = Math.abs(matrix[0][1])
    if (Math.abs(matrix[0][2]) > max) {
      max = Math.abs(matrix[0][2])
      p = 0
      q = 2
    }
    if (Math.abs(matrix[1][2]) > max) {
      max = Math.abs(matrix[1][2])
      p = 1
      q = 2
    }
    if (max < 1e-15) break
    const tau = (matrix[q][q] - matrix[p][p]) / (2 * matrix[p][q])
    const tangent = Math.sign(tau) / (Math.abs(tau) + Math.sqrt(1 + tau * tau))
    const cosine = 1 / Math.sqrt(1 + tangent * tangent)
    const sine = tangent * cosine
    const rotation = [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ]
    rotation[p][p] = cosine
    rotation[q][q] = cosine
    rotation[p][q] = sine
    rotation[q][p] = -sine
    const rotated = multiply(matrix, rotation)
    const next = multiply(transpose(rotation), rotated)
    for (let row = 0; row < 3; row += 1) matrix[row] = next[row]
    vectors = multiply(vectors, rotation)
  }
  return { vectors, values: [matrix[0][0], matrix[1][1], matrix[2][2]] }
}

function svd3(matrix) {
  const ata = multiply(transpose(matrix), matrix)
  const eigen = jacobiEigen(ata)
  const singular = eigen.values.map((value) => Math.sqrt(Math.max(0, value)))
  const u = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ]
  for (let column = 0; column < 3; column += 1) {
    const axis = [eigen.vectors[0][column], eigen.vectors[1][column], eigen.vectors[2][column]]
    const projected = multiplyVector(matrix, axis)
    const inverse = singular[column] > 1e-12 ? 1 / singular[column] : 0
    for (let row = 0; row < 3; row += 1) u[row][column] = projected[row] * inverse
  }
  return { u, singular, v: eigen.vectors }
}

function umeyama(source, target) {
  const count = source.length
  const sourceCenter = [0, 0, 0]
  const targetCenter = [0, 0, 0]
  for (let index = 0; index < count; index += 1) {
    for (let axis = 0; axis < 3; axis += 1) {
      sourceCenter[axis] += source[index][axis]
      targetCenter[axis] += target[index][axis]
    }
  }
  for (let axis = 0; axis < 3; axis += 1) {
    sourceCenter[axis] /= count
    targetCenter[axis] /= count
  }
  const covariance = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ]
  let variance = 0
  for (let index = 0; index < count; index += 1) {
    const from = source[index].map((value, axis) => value - sourceCenter[axis])
    const to = target[index].map((value, axis) => value - targetCenter[axis])
    variance += from[0] * from[0] + from[1] * from[1] + from[2] * from[2]
    for (let row = 0; row < 3; row += 1) {
      for (let column = 0; column < 3; column += 1) covariance[row][column] += to[row] * from[column]
    }
  }
  variance /= count
  const { u, singular, v } = svd3(covariance.map((row) => row.map((value) => value / count)))
  const reflection = det3(u) * det3(v) < 0 ? -1 : 1
  const signed = multiply(u, [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, reflection],
  ])
  const rotation = multiply(signed, transpose(v))
  let numerator = 0
  for (let axis = 0; axis < 3; axis += 1) numerator += axis === 2 ? reflection * singular[axis] : singular[axis]
  const scale = numerator / variance
  const rotated = multiplyVector(rotation, sourceCenter)
  const translation = targetCenter.map((value, axis) => value - scale * rotated[axis])
  return { rotation, scale, translation }
}

function applyPoint(transform, point) {
  const rotated = multiplyVector(transform.rotation, point)
  return rotated.map((value, axis) => transform.scale * value + transform.translation[axis])
}

function applyNormal(transform, normal) {
  const rotated = multiplyVector(transform.rotation, normal)
  const length = Math.hypot(rotated[0], rotated[1], rotated[2]) || 1
  return rotated.map((value) => value / length)
}

function geometryOf(node, transform) {
  const mesh = node.getMesh()
  if (!mesh) throw new Error(`${node.getName()} has no mesh`)
  const primitive = mesh.listPrimitives()[0]
  const position = primitive.getAttribute('POSITION')
  const normal = primitive.getAttribute('NORMAL')
  const index = primitive.getIndices()
  const wm = node.getWorldMatrix()
  const positions = new Float32Array(position.getCount() * 3)
  const normals = new Float32Array(position.getCount() * 3)
  for (let vertex = 0; vertex < position.getCount(); vertex += 1) {
    const element = position.getElement(vertex, [])
    const world = [
      wm[0] * element[0] + wm[4] * element[1] + wm[8] * element[2] + wm[12],
      wm[1] * element[0] + wm[5] * element[1] + wm[9] * element[2] + wm[13],
      wm[2] * element[0] + wm[6] * element[1] + wm[10] * element[2] + wm[14],
    ]
    const placed = applyPoint(transform, world)
    positions[vertex * 3] = placed[0]
    positions[vertex * 3 + 1] = placed[1]
    positions[vertex * 3 + 2] = placed[2]
    let nx = 0
    let ny = 0
    let nz = 1
    if (normal) {
      const raw = normal.getElement(vertex, [])
      const worldNormal = [
        wm[0] * raw[0] + wm[4] * raw[1] + wm[8] * raw[2],
        wm[1] * raw[0] + wm[5] * raw[1] + wm[9] * raw[2],
        wm[2] * raw[0] + wm[6] * raw[1] + wm[10] * raw[2],
      ]
      const turned = applyNormal(transform, worldNormal)
      nx = turned[0]
      ny = turned[1]
      nz = turned[2]
    }
    normals[vertex * 3] = nx
    normals[vertex * 3 + 1] = ny
    normals[vertex * 3 + 2] = nz
  }
  let indices
  if (index) {
    indices = new Uint32Array(index.getCount())
    for (let cursor = 0; cursor < index.getCount(); cursor += 1) indices[cursor] = index.getScalar(cursor)
  } else {
    indices = new Uint32Array(position.getCount())
    for (let cursor = 0; cursor < position.getCount(); cursor += 1) indices[cursor] = cursor
  }
  return { positions, normals, indices }
}

function mergeGeometry(parts) {
  let vertexCount = 0
  let indexCount = 0
  for (const part of parts) {
    vertexCount += part.positions.length / 3
    indexCount += part.indices.length
  }
  const positions = new Float32Array(vertexCount * 3)
  const normals = new Float32Array(vertexCount * 3)
  const indices = new Uint32Array(indexCount)
  let vertexBase = 0
  let indexBase = 0
  for (const part of parts) {
    positions.set(part.positions, vertexBase * 3)
    normals.set(part.normals, vertexBase * 3)
    for (let cursor = 0; cursor < part.indices.length; cursor += 1) {
      indices[indexBase + cursor] = part.indices[cursor] + vertexBase
    }
    vertexBase += part.positions.length / 3
    indexBase += part.indices.length
  }
  return { positions, normals, indices }
}

function collect(byName, names) {
  const points = []
  for (const name of names) {
    const node = byName.get(name)
    if (!node) throw new Error(`Missing ${name}`)
    points.push(...worldPoints(node, 2))
  }
  return points
}

async function main() {
  const io = new NodeIO().registerExtensions([KHRDracoMeshCompression]).registerDependencies({
    'draco3d.decoder': await draco3d.createDecoderModule(),
    'draco3d.encoder': await draco3d.createEncoderModule(),
  })
  const skeleton = await io.read(resolve(root, 'public/models/skeleton.glb'))
  const female = await io.read(await sourcePath())
  const skeletonNodes = new Map(skeleton.getRoot().listNodes().map((node) => [node.getName(), node]))
  const femaleNodes = new Map(female.getRoot().listNodes().map((node) => [node.getName(), node]))
  const hipRight = worldPoints(skeletonNodes.get('Hip bone.r'), 1)
  const hipLeft = hipRight.map((point) => [-point[0], point[1], point[2]])
  const target = landmarks(hipRight, hipLeft, worldPoints(skeletonNodes.get('Sacrum'), 1), worldPoints(skeletonNodes.get('Coccyx'), 1))
  const source = landmarks(
    collect(femaleNodes, ['VH_F_ilium_compact_bone_R', 'VH_F_ischium_compact_bone_R', 'VH_F_pubis_compact_bone_R']),
    collect(femaleNodes, ['VH_F_ilium_compact_bone_L', 'VH_F_ischium_compact_bone_L', 'VH_F_pubis_compact_bone_L']),
    worldPoints(femaleNodes.get('VH_F_sacrum'), 2),
    worldPoints(femaleNodes.get('VH_F_coccyx'), 1),
  )
  const transform = umeyama(source, target)
  let error = 0
  for (let index = 0; index < source.length; index += 1) {
    const placed = applyPoint(transform, source[index])
    const dx = placed[0] - target[index][0]
    const dy = placed[1] - target[index][1]
    const dz = placed[2] - target[index][2]
    error += dx * dx + dy * dy + dz * dz
  }
  const rmsMm = Math.sqrt(error / source.length) * 1000
  console.log('scale', transform.scale.toFixed(4), 'translation', transform.translation.map((value) => value.toFixed(4)), 'rms mm', rmsMm.toFixed(1))
  if (rmsMm > 25) throw new Error(`Pelvic registration residual ${rmsMm.toFixed(1)} mm is too large`)

  const document = new Document()
  const buffer = document.createBuffer()
  const scene = document.createScene()
  const group = document.createNode('Organs')
  scene.addChild(group)
  for (const organ of ORGANS) {
    const parts = organ.nodes.map((name) => {
      const node = femaleNodes.get(name)
      if (!node?.getMesh()) throw new Error(`Missing mesh ${name}`)
      return geometryOf(node, transform)
    })
    const geometry = mergeGeometry(parts)
    const material = document
      .createMaterial(organ.name)
      .setDoubleSided(true)
      .setMetallicFactor(0)
      .setRoughnessFactor(0.62)
      .setBaseColorFactor(organ.color)
    const primitive = document
      .createPrimitive()
      .setAttribute('POSITION', document.createAccessor().setType('VEC3').setArray(geometry.positions).setBuffer(buffer))
      .setAttribute('NORMAL', document.createAccessor().setType('VEC3').setArray(geometry.normals).setBuffer(buffer))
      .setIndices(document.createAccessor().setType('SCALAR').setArray(geometry.indices).setBuffer(buffer))
      .setMaterial(material)
    const meshNode = document.createNode(organ.name).setMesh(document.createMesh(organ.name).addPrimitive(primitive))
    meshNode.setExtras({ sex: 'female' })
    group.addChild(meshNode)
    let min = [Infinity, Infinity, Infinity]
    let max = [-Infinity, -Infinity, -Infinity]
    for (let index = 0; index < geometry.positions.length; index += 3) {
      for (let axis = 0; axis < 3; axis += 1) {
        min[axis] = Math.min(min[axis], geometry.positions[index + axis])
        max[axis] = Math.max(max[axis], geometry.positions[index + axis])
      }
    }
    console.log(organ.name, min.map((value) => value.toFixed(3)).join(','), '..', max.map((value) => value.toFixed(3)).join(','))
  }
  await document.transform(prune(), draco({ method: 'edgebreaker' }))
  const outPath = resolve(root, 'public/models/hd/female-pelvis.glb')
  await io.write(outPath, document)
  const bytes = readFileSync(outPath)
  console.log('female-pelvis.glb', bytes.length, createHash('sha256').update(bytes).digest('hex'))
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
