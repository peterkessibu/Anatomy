/**
 * Build the spinal cord meshes.
 *
 * The Open3Dmodel cord is a thoracic segment. Its T6–T8 vertebrae are the same
 * shapes as the overview skeleton. Each bone gets its own similarity
 * (scale about its centroid, then translate onto the skeleton bone). Those
 * three similarities agree, so the field is smooth, and the segment lands in
 * the canal. The segment is only about 12 cm long, so it cannot be the cord
 * from the foramen magnum to the conus.
 *
 * The mesh students select is a tube along the vertebral-canal centerline,
 * with a cervical enlargement, a lumbar enlargement, and a conus. Where the
 * registered Open3D segment exists, the tube is pulled onto that centerline.
 * The name says it is an approximation.
 *
 *   node scripts/build-spinal-cord.mjs /tmp/spinal-cord.glb
 */
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { Document, NodeIO } from '@gltf-transform/core'
import { KHRDracoMeshCompression } from '@gltf-transform/extensions'
import { draco, prune } from '@gltf-transform/functions'
import draco3d from 'draco3dgltf'

const root = resolve(import.meta.dirname, '..')
const cordPath = process.argv[2] || '/tmp/spinal-cord.glb'
const LEVELS = [
  ['Atlas (C1)', 0.0056],
  ['Axis (C2)', 0.0062],
  ['Cervical vertebrae (C3)', 0.0068],
  ['Cervical vertebrae (C4)', 0.0073],
  ['Cervical vertebrae (C5)', 0.0075],
  ['Cervical vertebrae (C6)', 0.0072],
  ['Cervical vertebrae (C7)', 0.0066],
  ['Thoracic vertebrae (T1)', 0.0058],
  ['Thoracic vertebrae (T2)', 0.005],
  ['Thoracic vertebrae (T3)', 0.0047],
  ['Thoracic vertebrae (T4)', 0.0046],
  ['Thoracic vertebrae (T5)', 0.0045],
  ['Thoracic vertebrae (T6)', 0.0045],
  ['Thoracic vertebrae (T7)', 0.0045],
  ['Thoracic vertebrae (T8)', 0.0046],
  ['Thoracic vertebrae (T9)', 0.0048],
  ['Thoracic vertebrae (T10)', 0.0052],
  ['Thoracic vertebrae (T11)', 0.0058],
  ['Thoracic vertebrae (T12)', 0.0064],
  ['Lumbar vertebrae (L1)', 0.0052],
  ['Lumbar vertebrae (L2)', 0.0016],
]

function nodeVerts(doc, name) {
  const node = doc.getRoot().listNodes().find((entry) => entry.getName() === name)
  if (!node?.getMesh()) return null
  const pos = node.getMesh().listPrimitives()[0].getAttribute('POSITION')
  const out = []
  for (let index = 0; index < pos.getCount(); index += 1) out.push(pos.getElement(index, []))
  return out
}

function centroid(verts) {
  const center = [0, 0, 0]
  for (const vertex of verts) for (let axis = 0; axis < 3; axis += 1) center[axis] += vertex[axis]
  return center.map((value) => value / verts.length)
}

function rmsRadius(verts, center) {
  let sum = 0
  for (const vertex of verts) {
    sum += Math.hypot(vertex[0] - center[0], vertex[1] - center[1], vertex[2] - center[2])
  }
  return sum / verts.length
}

/** Similarity that drops a cord-file bone onto the matching skeleton bone. */
function boneSimilarity(cordVerts, skelVerts) {
  const cordCenter = centroid(cordVerts)
  const skelCenter = centroid(skelVerts)
  const scale = rmsRadius(skelVerts, skelCenter) / rmsRadius(cordVerts, cordCenter)
  return { scale, cordCenter, skelCenter }
}

function applySimilarity(vertex, fit) {
  return [
    fit.scale * (vertex[0] - fit.cordCenter[0]) + fit.skelCenter[0],
    fit.scale * (vertex[1] - fit.cordCenter[1]) + fit.skelCenter[1],
    fit.scale * (vertex[2] - fit.cordCenter[2]) + fit.skelCenter[2],
  ]
}

function canalPoint(verts) {
  let zMin = Infinity
  let zMax = -Infinity
  let ySum = 0
  for (const vertex of verts) {
    zMin = Math.min(zMin, vertex[2])
    zMax = Math.max(zMax, vertex[2])
    ySum += vertex[1]
  }
  return [0, ySum / verts.length, zMin + 0.32 * (zMax - zMin)]
}

function subdivide(points, radii) {
  const nextPoints = []
  const nextRadii = []
  for (let index = 0; index < points.length - 1; index += 1) {
    nextPoints.push(points[index])
    nextRadii.push(radii[index])
    const span = Math.hypot(
      points[index + 1][0] - points[index][0],
      points[index + 1][1] - points[index][1],
      points[index + 1][2] - points[index][2],
    )
    const steps = Math.max(1, Math.round(span / 0.012))
    for (let step = 1; step < steps; step += 1) {
      const t = step / steps
      nextPoints.push([
        points[index][0] * (1 - t) + points[index + 1][0] * t,
        points[index][1] * (1 - t) + points[index + 1][1] * t,
        points[index][2] * (1 - t) + points[index + 1][2] * t,
      ])
      nextRadii.push(radii[index] * (1 - t) + radii[index + 1] * t)
    }
  }
  nextPoints.push(points.at(-1))
  nextRadii.push(radii.at(-1))
  return [nextPoints, nextRadii]
}

function normalize(vector) {
  const length = Math.hypot(vector[0], vector[1], vector[2]) || 1
  return [vector[0] / length, vector[1] / length, vector[2] / length]
}

function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}

function dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

function tubeGeometry(points, radii) {
  const sides = 18
  const positions = []
  const normals = []
  const indices = []
  let previousNormal = null
  for (let index = 0; index < points.length; index += 1) {
    const ahead = points[Math.min(points.length - 1, index + 1)]
    const behind = points[Math.max(0, index - 1)]
    const tangent = normalize([ahead[0] - behind[0], ahead[1] - behind[1], ahead[2] - behind[2]])
    let normal
    if (!previousNormal) {
      const helper = Math.abs(tangent[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]
      normal = normalize(cross(tangent, helper))
    } else {
      normal = normalize([
        previousNormal[0] - tangent[0] * dot(previousNormal, tangent),
        previousNormal[1] - tangent[1] * dot(previousNormal, tangent),
        previousNormal[2] - tangent[2] * dot(previousNormal, tangent),
      ])
    }
    previousNormal = normal
    const binormal = normalize(cross(tangent, normal))
    const transverse = radii[index] * 1.18
    const sagittal = radii[index] * 0.86
    for (let side = 0; side < sides; side += 1) {
      const angle = (side / sides) * Math.PI * 2
      const offset = [
        normal[0] * Math.cos(angle) * transverse + binormal[0] * Math.sin(angle) * sagittal,
        normal[1] * Math.cos(angle) * transverse + binormal[1] * Math.sin(angle) * sagittal,
        normal[2] * Math.cos(angle) * transverse + binormal[2] * Math.sin(angle) * sagittal,
      ]
      positions.push(points[index][0] + offset[0], points[index][1] + offset[1], points[index][2] + offset[2])
      const direction = normalize(offset)
      normals.push(direction[0], direction[1], direction[2])
    }
  }
  for (let index = 0; index < points.length - 1; index += 1) {
    for (let side = 0; side < sides; side += 1) {
      const next = (side + 1) % sides
      const a = index * sides + side
      const b = index * sides + next
      const c = (index + 1) * sides + side
      const d = (index + 1) * sides + next
      indices.push(a, c, b, b, c, d)
    }
  }
  return { positions: new Float32Array(positions), normals: new Float32Array(normals), indices: new Uint32Array(indices) }
}

function addMesh(document, buffer, parent, name, geometry, color) {
  const material = document
    .createMaterial(name)
    .setDoubleSided(true)
    .setMetallicFactor(0)
    .setRoughnessFactor(0.55)
    .setBaseColorFactor(color)
  const position = document.createAccessor().setType('VEC3').setArray(geometry.positions).setBuffer(buffer)
  const normal = document.createAccessor().setType('VEC3').setArray(geometry.normals).setBuffer(buffer)
  const index = document.createAccessor().setType('SCALAR').setArray(geometry.indices).setBuffer(buffer)
  const primitive = document
    .createPrimitive()
    .setAttribute('POSITION', position)
    .setAttribute('NORMAL', normal)
    .setIndices(index)
    .setMaterial(material)
  parent.addChild(document.createNode(name).setMesh(document.createMesh(name).addPrimitive(primitive)))
}

async function encoderIO() {
  return new NodeIO().registerExtensions([KHRDracoMeshCompression]).registerDependencies({
    'draco3d.decoder': await draco3d.createDecoderModule(),
    'draco3d.encoder': await draco3d.createEncoderModule(),
  })
}

async function main() {
  const io = await encoderIO()
  const cord = await io.read(cordPath)
  const skeleton = await io.read(resolve(root, 'public/models/skeleton.glb'))
  const shared = ['Thoracic vertebrae (T6)', 'Thoracic vertebrae (T7)', 'Thoracic vertebrae (T8)']
  const fits = shared.map((name) => {
    const fit = boneSimilarity(nodeVerts(cord, name), nodeVerts(skeleton, name))
    console.log(
      name,
      'scale',
      fit.scale.toFixed(4),
      'translation',
      fit.skelCenter.map((value, index) => (value - fit.scale * fit.cordCenter[index]).toFixed(4)),
    )
    return { name, ...fit, y: centroid(nodeVerts(skeleton, name))[1] }
  })
  const scaleSpread = Math.max(...fits.map((fit) => fit.scale)) - Math.min(...fits.map((fit) => fit.scale))
  if (scaleSpread > 0.01) console.warn('per-vertebra scales disagree by', scaleSpread)

  function warp(vertex) {
    const y = vertex[1]
    const anchors = fits
      .map((fit) => ({ fit, at: fit.cordCenter[1] }))
      .sort((a, b) => a.at - b.at)
    let lower = anchors[0]
    let upper = anchors.at(-1)
    for (let index = 0; index < anchors.length - 1; index += 1) {
      if (y >= anchors[index].at && y <= anchors[index + 1].at) {
        lower = anchors[index]
        upper = anchors[index + 1]
      }
    }
    const span = upper.at - lower.at || 1
    const t = Math.min(1, Math.max(0, (y - lower.at) / span))
    const a = applySimilarity(vertex, lower.fit)
    const b = applySimilarity(vertex, upper.fit)
    return [a[0] * (1 - t) + b[0] * t, a[1] * (1 - t) + b[1] * t, a[2] * (1 - t) + b[2] * t]
  }

  const cordVerts = nodeVerts(cord, 'Spinal cord').map(warp)
  let yMin = Infinity
  let yMax = -Infinity
  for (const vertex of cordVerts) {
    yMin = Math.min(yMin, vertex[1])
    yMax = Math.max(yMax, vertex[1])
  }
  console.log('registered cord y', yMin.toFixed(3), yMax.toFixed(3), 'verts', cordVerts.length)

  const points = []
  const radii = []
  for (const [name, radius] of LEVELS) {
    const verts = nodeVerts(skeleton, name)
    if (!verts) throw new Error(`Missing ${name}`)
    points.push(canalPoint(verts))
    radii.push(radius)
  }
  let guideError = 0
  let guideCount = 0
  for (let index = 0; index < points.length; index += 1) {
    const y = points[index][1]
    if (y < yMin || y > yMax) continue
    const near = cordVerts.filter((vertex) => Math.abs(vertex[1] - y) < 0.008)
    if (near.length < 8) continue
    const center = centroid(near)
    const error = Math.hypot(center[0] - points[index][0], center[2] - points[index][2])
    guideError += error
    guideCount += 1
    points[index] = [
      points[index][0] * 0.25 + center[0] * 0.75,
      points[index][1],
      points[index][2] * 0.25 + center[2] * 0.75,
    ]
  }
  console.log('thoracic guide samples', guideCount, 'mean canal error m', guideCount ? (guideError / guideCount).toFixed(4) : 'n/a')

  const [densePoints, denseRadii] = subdivide(points, radii)
  const geometry = tubeGeometry(densePoints, denseRadii)

  const document = new Document()
  const buffer = document.createBuffer()
  const scene = document.createScene()
  const group = document.createNode('Spinal cord')
  scene.addChild(group)
  addMesh(document, buffer, group, 'Spinal cord (approximation)', geometry, [0.84, 0.7, 0.66, 1])
  await document.transform(prune(), draco({ method: 'edgebreaker' }))
  const outPath = resolve(root, 'public/models/hd/spinal-cord.glb')
  await io.write(outPath, document)
  const bytes = readFileSync(outPath)
  console.log('wrote', outPath, bytes.length, createHash('sha256').update(bytes).digest('hex'))

  const brain = await io.read(resolve(root, 'public/models/hd/brain.glb'))
  const brainScene = brain.getRoot().listScenes()[0]
  for (const child of [...brainScene.listChildren()]) {
    if (child.getName() === 'Spinal cord') child.dispose()
  }
  const medulla = []
  for (const node of brain.getRoot().listNodes()) {
    if (!/medulla/i.test(node.getName() || '') || !node.getMesh()) continue
    const pos = node.getMesh().listPrimitives()[0].getAttribute('POSITION')
    for (let index = 0; index < pos.getCount(); index += 1) medulla.push(pos.getElement(index, []))
  }
  const tip = medulla.filter((vertex) => vertex[2] < 1478)
  const start = centroid(tip.length ? tip : medulla)
  const mid = centroid(medulla)
  const direction = normalize([start[0] - mid[0], start[1] - mid[1], start[2] - mid[2]])
  const neuroPoints = []
  const neuroRadii = []
  for (let step = 0; step <= 16; step += 1) {
    const distance = 4 + step * 3.2
    neuroPoints.push([
      start[0] + direction[0] * distance,
      start[1] + direction[1] * distance,
      start[2] + direction[2] * distance,
    ])
    neuroRadii.push(6.2 * (1 - step / 22))
  }
  const neuroGeometry = tubeGeometry(neuroPoints, neuroRadii)
  const brainBuffer = brain.getRoot().listBuffers()[0] ?? brain.createBuffer()
  const neuroGroup = brain.createNode('Spinal cord')
  brainScene.addChild(neuroGroup)
  addMesh(brain, brainBuffer, neuroGroup, 'Spinal cord (approximation)', neuroGeometry, [0.84, 0.7, 0.66, 1])
  await brain.transform(prune(), draco({ method: 'edgebreaker' }))
  const brainPath = resolve(root, 'public/models/hd/brain.glb')
  await io.write(brainPath, brain)
  const brainBytes = readFileSync(brainPath)
  console.log('brain', brainBytes.length, createHash('sha256').update(brainBytes).digest('hex'))

  const fmaPath = resolve(root, 'public/models/hd/fma.json')
  const fma = JSON.parse(readFileSync(fmaPath, 'utf8'))
  fma.spinal_cord_approximation = { fma: 'FMA7647', bp3d: '', name: 'spinal cord (approximation)' }
  writeFileSync(fmaPath, JSON.stringify(fma, null, 2))
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
