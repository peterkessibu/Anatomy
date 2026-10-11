/**
 * Derived membrane shells from the real heart, lung, and brain meshes.
 *
 * Visceral pleura is a thin normal-offset of each lung. Parietal pleura,
 * pericardium, and dura are convex hulls of those surfaces, pushed a little
 * outward. Names say they are derived. They are not scanned membranes.
 *
 *   node scripts/build-membranes.mjs
 */
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { Document, NodeIO } from '@gltf-transform/core'
import { KHRDracoMeshCompression } from '@gltf-transform/extensions'
import { draco, prune } from '@gltf-transform/functions'
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js'
import { Vector3 } from 'three'
import draco3d from 'draco3dgltf'

const root = resolve(import.meta.dirname, '..')

function nodeGeometry(node) {
  const primitive = node.getMesh()?.listPrimitives()[0]
  if (!primitive) return null
  const pos = primitive.getAttribute('POSITION')
  const index = primitive.getIndices()
  const positions = new Float32Array(pos.getCount() * 3)
  for (let i = 0; i < pos.getCount(); i += 1) {
    const element = pos.getElement(i, [])
    positions[i * 3] = element[0]
    positions[i * 3 + 1] = element[1]
    positions[i * 3 + 2] = element[2]
  }
  let indices
  if (index) {
    indices = new Uint32Array(index.getCount())
    for (let i = 0; i < index.getCount(); i += 1) indices[i] = index.getScalar(i)
  } else {
    indices = new Uint32Array(pos.getCount())
    for (let i = 0; i < pos.getCount(); i += 1) indices[i] = i
  }
  return { positions, indices }
}

function centroidOf(positions) {
  const center = [0, 0, 0]
  const count = positions.length / 3
  for (let i = 0; i < positions.length; i += 3) {
    center[0] += positions[i]
    center[1] += positions[i + 1]
    center[2] += positions[i + 2]
  }
  return center.map((value) => value / count)
}

function offsetSurface(geometry, distance) {
  const { positions, indices } = geometry
  const normals = new Float32Array(positions.length)
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3
    const b = indices[i + 1] * 3
    const c = indices[i + 2] * 3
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
  const center = centroidOf(positions)
  let outward = 0
  for (let i = 0; i < positions.length; i += 30) {
    outward += normals[i] * (positions[i] - center[0]) + normals[i + 1] * (positions[i + 1] - center[1]) + normals[i + 2] * (positions[i + 2] - center[2])
  }
  const sign = outward < 0 ? -1 : 1
  const out = new Float32Array(positions.length)
  const outNormals = new Float32Array(positions.length)
  for (let i = 0; i < positions.length; i += 3) {
    const length = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1
    const nx = (normals[i] / length) * sign
    const ny = (normals[i + 1] / length) * sign
    const nz = (normals[i + 2] / length) * sign
    out[i] = positions[i] + nx * distance
    out[i + 1] = positions[i + 1] + ny * distance
    out[i + 2] = positions[i + 2] + nz * distance
    outNormals[i] = nx
    outNormals[i + 1] = ny
    outNormals[i + 2] = nz
  }
  return { positions: out, normals: outNormals, indices }
}

function samplePoints(geometry, limit) {
  const { positions } = geometry
  const count = positions.length / 3
  const step = Math.max(1, Math.floor(count / limit))
  const points = []
  for (let i = 0; i < count; i += step) {
    points.push(new Vector3(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]))
  }
  return points
}

function hullGeometry(geometries, distance) {
  const points = geometries.flatMap((geometry) => samplePoints(geometry, 2500))
  const center = new Vector3()
  for (const point of points) center.add(point)
  center.multiplyScalar(1 / points.length)
  const expanded = points.map((point) => {
    const direction = point.clone().sub(center)
    const length = direction.length() || 1
    return point.add(direction.multiplyScalar(distance / length))
  })
  const hull = new ConvexGeometry(expanded)
  const position = hull.getAttribute('position')
  const normal = hull.getAttribute('normal')
  return {
    positions: new Float32Array(position.array),
    normals: new Float32Array(normal.array),
    indices: null,
  }
}

function addMesh(document, buffer, parent, name, geometry, color) {
  const material = document
    .createMaterial(name)
    .setDoubleSided(true)
    .setMetallicFactor(0)
    .setRoughnessFactor(0.62)
    .setAlphaMode('BLEND')
    .setBaseColorFactor(color)
  const position = document.createAccessor().setType('VEC3').setArray(geometry.positions).setBuffer(buffer)
  const normal = document.createAccessor().setType('VEC3').setArray(geometry.normals).setBuffer(buffer)
  const primitive = document.createPrimitive().setAttribute('POSITION', position).setAttribute('NORMAL', normal).setMaterial(material)
  if (geometry.indices) {
    primitive.setIndices(document.createAccessor().setType('SCALAR').setArray(geometry.indices).setBuffer(buffer))
  }
  parent.addChild(document.createNode(name).setMesh(document.createMesh(name).addPrimitive(primitive)))
}

function bboxOf(doc) {
  let min = [Infinity, Infinity, Infinity]
  let max = [-Infinity, -Infinity, -Infinity]
  for (const node of doc.getRoot().listNodes()) {
    const geometry = nodeGeometry(node)
    if (!geometry) continue
    for (let i = 0; i < geometry.positions.length; i += 3) {
      for (let axis = 0; axis < 3; axis += 1) {
        min[axis] = Math.min(min[axis], geometry.positions[i + axis])
        max[axis] = Math.max(max[axis], geometry.positions[i + axis])
      }
    }
  }
  const sizeY = max[1] - min[1]
  const center = min.map((value, axis) => (value + max[axis]) / 2)
  return { sizeY, center }
}

function fitFor(bounds, height, centerY) {
  const scale = height / bounds.sizeY
  return {
    scale,
    position: [-bounds.center[0] * scale, centerY - bounds.center[1] * scale, -bounds.center[2] * scale],
  }
}

async function encoder() {
  return new NodeIO().registerExtensions([KHRDracoMeshCompression]).registerDependencies({
    'draco3d.decoder': await draco3d.createDecoderModule(),
    'draco3d.encoder': await draco3d.createEncoderModule(),
  })
}

async function writeDoc(io, meshes, filename) {
  const document = new Document()
  const buffer = document.createBuffer()
  const scene = document.createScene()
  const group = document.createNode('Fascia')
  scene.addChild(group)
  for (const mesh of meshes) addMesh(document, buffer, group, mesh.name, mesh.geometry, mesh.color)
  await document.transform(prune(), draco({ method: 'edgebreaker' }))
  const outPath = resolve(root, 'public/models/hd', filename)
  await io.write(outPath, document)
  const bytes = readFileSync(outPath)
  console.log(filename, bytes.length, createHash('sha256').update(bytes).digest('hex'))
}

async function main() {
  const io = await encoder()
  const heart = await io.read(resolve(root, 'public/models/hd/heart.glb'))
  const brain = await io.read(resolve(root, 'public/models/hd/brain.glb'))
  const torso = await io.read(resolve(root, 'public/models/hd/torso-organs.glb'))
  const heartFit = fitFor(bboxOf(heart), 0.85, 0.72)
  const brainFit = fitFor(bboxOf(brain), 0.7, 0.82)
  console.log('heart fit', heartFit)
  console.log('brain fit', brainFit)

  const heartWalls = heart.getRoot().listNodes().filter((node) => {
    const name = (node.getName() || '').toLowerCase()
    return node.getMesh() && name.includes('wall') && !name.includes('papillary')
  })
  console.log('heart walls', heartWalls.map((node) => node.getName()))
  const pericardium = hullGeometry(heartWalls.map(nodeGeometry), 8)
  await writeDoc(io, [{ name: 'Pericardium (derived)', geometry: pericardium, color: [0.86, 0.78, 0.72, 0.42] }], 'heart-membranes.glb')

  const outerBrain = brain.getRoot().listNodes().filter((node) => {
    if (!node.getMesh()) return false
    const parent = (node.getParentNode()?.getName() || '').toLowerCase()
    const name = (node.getName() || '').toLowerCase()
    if (parent === 'ventricles' || parent === 'nerves' || parent === 'spinal cord') return false
    if (/thalamus|hypothalamus|insula|white matter/.test(name)) return false
    return parent === 'cerebrum' || parent === 'cerebellum' || parent === 'brainstem'
  })
  const dura = hullGeometry(outerBrain.map(nodeGeometry), 4)
  await writeDoc(io, [{ name: 'Dura mater (derived)', geometry: dura, color: [0.78, 0.82, 0.86, 0.38] }], 'dura.glb')

  function torsoMesh(name) {
    const node = torso.getRoot().listNodes().find((entry) => entry.getName() === name && entry.getMesh())
    if (!node) throw new Error(`Missing ${name}`)
    return nodeGeometry(node)
  }
  const membranes = [
    { name: 'Pericardium (derived)', geometry: hullGeometry([torsoMesh('Heart')], 0.008), color: [0.86, 0.78, 0.72, 0.42] },
    { name: 'Left visceral pleura (derived)', geometry: offsetSurface(torsoMesh('Left lung'), 0.003), color: [0.78, 0.86, 0.84, 0.4] },
    { name: 'Right visceral pleura (derived)', geometry: offsetSurface(torsoMesh('Right lung'), 0.003), color: [0.76, 0.84, 0.82, 0.4] },
    { name: 'Left parietal pleura (derived)', geometry: hullGeometry([torsoMesh('Left lung')], 0.014), color: [0.62, 0.74, 0.82, 0.28] },
    { name: 'Right parietal pleura (derived)', geometry: hullGeometry([torsoMesh('Right lung')], 0.014), color: [0.6, 0.72, 0.8, 0.28] },
  ]
  await writeDoc(io, membranes, 'torso-membranes.glb')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
