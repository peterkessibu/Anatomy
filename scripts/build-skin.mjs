/**
 * Whole-body skin from BodyParts3D 3.0 95% `FMA7163.obj`
 * (CC BY-SA 2.1 Japan). The OBJ is millimetres in the same frame as the torso
 * organs, so it uses that placement and stays in the overview skeleton's local
 * frame. The archive mesh is about 1.6 million triangles and mixes the outer
 * surface with internal sheets, so this keeps an outward shell and decimates it.
 *
 * The one surface is then cut into the existing catalog regions (head, torso,
 * left and right arm, left and right leg). Those cuts follow the gaps between
 * the trunk and the limbs in this file. They are not separately scanned organs.
 *
 * The OBJ is not committed. Extract `FMA7163.obj` from
 * https://dbarchive.biosciencedbc.jp/data/bodyparts3d/20110915/BodyParts3D_3.0_obj_95.zip
 * and pass its path:
 *   node scripts/build-skin.mjs /tmp/skin/FMA7163.obj
 */
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { Document, NodeIO } from '@gltf-transform/core'
import { KHRDracoMeshCompression } from '@gltf-transform/extensions'
import { draco, prune } from '@gltf-transform/functions'
import draco3d from 'draco3dgltf'
import { MeshoptSimplifier } from 'meshoptimizer'

const root = resolve(import.meta.dirname, '..')
const SCALE = 0.00102
const TRANSLATE_Y = 0.048774
const TRANSLATE_Z = -0.100294
const SKIN_COLOR = [0.91, 0.74, 0.64, 1]

const REGIONS = [
  ['Skin of the head', 'head'],
  ['Skin of the torso', 'torso'],
  ['Skin of the left arm', 'arm_left'],
  ['Skin of the right arm', 'arm_right'],
  ['Skin of the left leg', 'leg_left'],
  ['Skin of the right leg', 'leg_right'],
]

function place(x, y, z) {
  return [SCALE * x, SCALE * z + TRANSLATE_Y, -SCALE * y + TRANSLATE_Z]
}

/**
 * Positive X is the subject's left, matching the organs already in this frame.
 * Cuts come from the |x| gaps in FMA7163: arms leave the trunk near 17 cm,
 * hands end near y = 0.68, and the neck is the narrow column above y = 1.45.
 */
function regionOf(x, y) {
  const ax = Math.abs(x)
  const side = x >= 0 ? 'left' : 'right'
  if (y >= 1.45 || (y >= 1.38 && ax < 0.1)) return 'head'
  if (y >= 1.38 && ax >= 0.1) return side === 'left' ? 'arm_left' : 'arm_right'
  if (y >= 0.68 && ax >= 0.175) return side === 'left' ? 'arm_left' : 'arm_right'
  if (y < 0.8) return side === 'left' ? 'leg_left' : 'leg_right'
  return 'torso'
}

function parseObj(path) {
  const lines = readFileSync(path, 'utf8').split('\n')
  let vertexCount = 0
  let faceCount = 0
  for (const line of lines) {
    if (line.startsWith('v ')) vertexCount += 1
    else if (line.startsWith('f ')) faceCount += 1
  }
  const positions = new Float32Array(vertexCount * 3)
  const indices = new Uint32Array(faceCount * 3)
  let vertex = 0
  let index = 0
  for (const line of lines) {
    if (line.startsWith('v ')) {
      const parts = line.split(' ')
      const [x, y, z] = place(Number(parts[1]), Number(parts[2]), Number(parts[3]))
      positions[vertex * 3] = x
      positions[vertex * 3 + 1] = y
      positions[vertex * 3 + 2] = z
      vertex += 1
    } else if (line.startsWith('f ')) {
      const corners = line.split(' ')
      if (corners.length !== 4) throw new Error(`Expected triangles, got ${line}`)
      for (let corner = 1; corner <= 3; corner += 1) {
        const id = Number(corners[corner].split('/')[0])
        indices[index] = id - 1
        index += 1
      }
    }
  }
  return { positions, indices }
}

function compact(indices, positions) {
  const remap = new Int32Array(positions.length / 3).fill(-1)
  const nextIndices = new Uint32Array(indices.length)
  const source = []
  let count = 0
  for (let cursor = 0; cursor < indices.length; cursor += 1) {
    const vertex = indices[cursor]
    let mapped = remap[vertex]
    if (mapped < 0) {
      mapped = count
      remap[vertex] = mapped
      source.push(vertex)
      count += 1
    }
    nextIndices[cursor] = mapped
  }
  const nextPositions = new Float32Array(count * 3)
  for (let vertex = 0; vertex < count; vertex += 1) {
    const from = source[vertex] * 3
    nextPositions[vertex * 3] = positions[from]
    nextPositions[vertex * 3 + 1] = positions[from + 1]
    nextPositions[vertex * 3 + 2] = positions[from + 2]
  }
  return { indices: nextIndices, positions: nextPositions }
}

function simplify(indices, positions, targetTriangles, error) {
  const [next, resultError] = MeshoptSimplifier.simplify(
    indices,
    positions,
    3,
    targetTriangles * 3,
    error,
    ['ErrorAbsolute', 'Permissive'],
  )
  const compacted = compact(next, positions)
  console.log(
    `simplify -> ${compacted.indices.length / 3} tris, ${compacted.positions.length / 3} verts, error ${resultError.toFixed(4)}`,
  )
  return compacted
}

function normalsFor(indices, positions) {
  const normals = new Float32Array(positions.length)
  for (let cursor = 0; cursor < indices.length; cursor += 3) {
    const a = indices[cursor] * 3
    const b = indices[cursor + 1] * 3
    const c = indices[cursor + 2] * 3
    const ax = positions[b] - positions[a]
    const ay = positions[b + 1] - positions[a + 1]
    const az = positions[b + 2] - positions[a + 2]
    const bx = positions[c] - positions[a]
    const by = positions[c + 1] - positions[a + 1]
    const bz = positions[c + 2] - positions[a + 2]
    const nx = ay * bz - az * by
    const ny = az * bx - ax * bz
    const nz = ax * by - ay * bx
    normals[a] += nx
    normals[a + 1] += ny
    normals[a + 2] += nz
    normals[b] += nx
    normals[b + 1] += ny
    normals[b + 2] += nz
    normals[c] += nx
    normals[c + 1] += ny
    normals[c + 2] += nz
  }
  for (let cursor = 0; cursor < normals.length; cursor += 3) {
    const length = Math.hypot(normals[cursor], normals[cursor + 1], normals[cursor + 2]) || 1
    normals[cursor] /= length
    normals[cursor + 1] /= length
    normals[cursor + 2] /= length
  }
  return normals
}

function sliceCenterZ(indices, positions) {
  const bins = new Map()
  for (let cursor = 0; cursor < indices.length; cursor += 3) {
    const y = (positions[indices[cursor] * 3 + 1] + positions[indices[cursor + 1] * 3 + 1] + positions[indices[cursor + 2] * 3 + 1]) / 3
    const z = (positions[indices[cursor] * 3 + 2] + positions[indices[cursor + 1] * 3 + 2] + positions[indices[cursor + 2] * 3 + 2]) / 3
    const bin = Math.round(y * 50)
    const entry = bins.get(bin) ?? { z: 0, n: 0 }
    entry.z += z
    entry.n += 1
    bins.set(bin, entry)
  }
  for (const entry of bins.values()) entry.z /= entry.n
  return bins
}

/** Drop triangles that face the body axis. Internal sheets point inward; the outer skin does not. */
function keepOuter(indices, positions) {
  const centers = sliceCenterZ(indices, positions)
  const kept = []
  let inward = 0
  for (let cursor = 0; cursor < indices.length; cursor += 3) {
    const a = indices[cursor] * 3
    const b = indices[cursor + 1] * 3
    const c = indices[cursor + 2] * 3
    const cx = (positions[a] + positions[b] + positions[c]) / 3
    const cy = (positions[a + 1] + positions[b + 1] + positions[c + 1]) / 3
    const cz = (positions[a + 2] + positions[b + 2] + positions[c + 2]) / 3
    const center = centers.get(Math.round(cy * 50))
    const vx = cx
    const vz = cz - (center?.z ?? 0)
    const ax = positions[b] - positions[a]
    const ay = positions[b + 1] - positions[a + 1]
    const az = positions[b + 2] - positions[a + 2]
    const bx = positions[c] - positions[a]
    const by = positions[c + 1] - positions[a + 1]
    const bz = positions[c + 2] - positions[a + 2]
    const nx = ay * bz - az * by
    const nz = ax * by - ay * bx
    if (nx * vx + nz * vz <= 0) {
      inward += 1
      continue
    }
    kept.push(indices[cursor], indices[cursor + 1], indices[cursor + 2])
  }
  console.log(`outer shell kept ${kept.length / 3} of ${indices.length / 3} (inward ${inward})`)
  return compact(new Uint32Array(kept), positions)
}

function splitRegions(indices, positions, normals) {
  const buckets = new Map(REGIONS.map(([, id]) => [id, []]))
  for (let cursor = 0; cursor < indices.length; cursor += 3) {
    const a = indices[cursor]
    const b = indices[cursor + 1]
    const c = indices[cursor + 2]
    const x = (positions[a * 3] + positions[b * 3] + positions[c * 3]) / 3
    const y = (positions[a * 3 + 1] + positions[b * 3 + 1] + positions[c * 3 + 1]) / 3
    buckets.get(regionOf(x, y)).push(a, b, c)
  }
  const pieces = []
  for (const [name, id] of REGIONS) {
    const raw = buckets.get(id)
    if (!raw || raw.length < 1500) throw new Error(`${name} has ${raw ? raw.length / 3 : 0} triangles`)
    const geometry = compact(new Uint32Array(raw), positions)
    // compact() numbers vertices by first use, which is the order of `raw`.
    const pieceNormals = new Float32Array(geometry.positions.length)
    const used = new Int32Array(positions.length / 3).fill(-1)
    let count = 0
    for (const vertex of raw) {
      if (used[vertex] >= 0) continue
      used[vertex] = count
      pieceNormals[count * 3] = normals[vertex * 3]
      pieceNormals[count * 3 + 1] = normals[vertex * 3 + 1]
      pieceNormals[count * 3 + 2] = normals[vertex * 3 + 2]
      count += 1
    }
    let min = [Infinity, Infinity, Infinity]
    let max = [-Infinity, -Infinity, -Infinity]
    for (let vertex = 0; vertex < geometry.positions.length; vertex += 3) {
      for (let axis = 0; axis < 3; axis += 1) {
        min[axis] = Math.min(min[axis], geometry.positions[vertex + axis])
        max[axis] = Math.max(max[axis], geometry.positions[vertex + axis])
      }
    }
    console.log(
      `${name} ${geometry.indices.length / 3} tris bbox ${min.map((value) => value.toFixed(3)).join(',')} .. ${max.map((value) => value.toFixed(3)).join(',')}`,
    )
    pieces.push({ name, positions: geometry.positions, normals: pieceNormals, indices: geometry.indices })
  }
  return pieces
}

async function main() {
  const source = process.argv[2] ?? '/tmp/skin/FMA7163.obj'
  await MeshoptSimplifier.ready
  console.log('reading', source)
  let geometry = parseObj(source)
  console.log(`parsed ${geometry.positions.length / 3} verts, ${geometry.indices.length / 3} tris`)
  geometry = simplify(geometry.indices, geometry.positions, 280000, 0.003)
  geometry = keepOuter(geometry.indices, geometry.positions)
  geometry = simplify(geometry.indices, geometry.positions, 70000, 0.005)
  const normals = normalsFor(geometry.indices, geometry.positions)
  const pieces = splitRegions(geometry.indices, geometry.positions, normals)

  const document = new Document()
  const buffer = document.createBuffer()
  const scene = document.createScene()
  const group = document.createNode('Skin')
  scene.addChild(group)
  for (const piece of pieces) {
    const material = document
      .createMaterial(piece.name)
      .setDoubleSided(false)
      .setMetallicFactor(0)
      .setRoughnessFactor(0.72)
      .setBaseColorFactor(SKIN_COLOR)
    const primitive = document
      .createPrimitive()
      .setAttribute('POSITION', document.createAccessor().setType('VEC3').setArray(piece.positions).setBuffer(buffer))
      .setAttribute('NORMAL', document.createAccessor().setType('VEC3').setArray(piece.normals).setBuffer(buffer))
      .setIndices(document.createAccessor().setType('SCALAR').setArray(piece.indices).setBuffer(buffer))
      .setMaterial(material)
    group.addChild(document.createNode(piece.name).setMesh(document.createMesh(piece.name).addPrimitive(primitive)))
  }
  const io = new NodeIO().registerExtensions([KHRDracoMeshCompression]).registerDependencies({
    'draco3d.decoder': await draco3d.createDecoderModule(),
    'draco3d.encoder': await draco3d.createEncoderModule(),
  })
  await document.transform(prune(), draco({ method: 'edgebreaker' }))
  const outPath = resolve(root, 'public/models/hd/skin.glb')
  await io.write(outPath, document)
  const bytes = readFileSync(outPath)
  console.log('skin.glb', bytes.length, createHash('sha256').update(bytes).digest('hex'))
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
