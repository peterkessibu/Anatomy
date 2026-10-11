/**
 * Lymph nodes, thymus, and palatine tonsils from Z-Anatomy LymphoidOrgans100.fbx
 * (CC BY-SA 4.0). The file is centimetres in the BodyParts3D frame. Dividing by
 * 100 puts it in the overview skeleton's local frame: the spleen, occiput, and
 * elbow already agree with this model. Spleen meshes are omitted because the
 * full-body spleen is already loaded. Flat helper curves (".j") are omitted.
 * This file has no lymphatic vessels.
 *
 * Requires the `assimp` CLI.
 *
 *   node scripts/build-lymph.mjs
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { Document, NodeIO } from '@gltf-transform/core'
import { KHRDracoMeshCompression } from '@gltf-transform/extensions'
import { draco, prune } from '@gltf-transform/functions'
import draco3d from 'draco3dgltf'

const root = resolve(import.meta.dirname, '..')
const SOURCE_URL = 'https://raw.githubusercontent.com/LluisV/Z-Anatomy/PC-Version/Resources/Models/FBX/LymphoidOrgans100.fbx'
const FBX = '/tmp/zanat/LymphoidOrgans100.fbx'
const CONVERTED = '/tmp/zanat/lymph-source.glb'

const NODE_COLOR = [0.78, 0.74, 0.38, 1]
const THYMUS_COLOR = [0.8, 0.62, 0.58, 1]
const TONSIL_COLOR = [0.74, 0.46, 0.5, 1]

async function sourceFbx() {
  if (existsSync(FBX)) return FBX
  mkdirSync('/tmp/zanat', { recursive: true })
  const response = await fetch(SOURCE_URL)
  if (!response.ok) throw new Error(`Could not download lymphoid FBX (${response.status})`)
  const { writeFileSync } = await import('node:fs')
  writeFileSync(FBX, Buffer.from(await response.arrayBuffer()))
  return FBX
}

function colorFor(name) {
  const lower = name.toLowerCase()
  if (lower.includes('thymus')) return THYMUS_COLOR
  if (lower.includes('tonsil')) return TONSIL_COLOR
  return NODE_COLOR
}

function keep(name) {
  const lower = name.toLowerCase()
  if (!lower || lower.includes('spleen')) return false
  if (/\.j$/.test(lower)) return false
  if (lower === 'lymph node') return false
  return true
}

function bake(node) {
  const primitive = node.getMesh()?.listPrimitives()[0]
  if (!primitive) return null
  const position = primitive.getAttribute('POSITION')
  const normal = primitive.getAttribute('NORMAL')
  const index = primitive.getIndices()
  if (!position) return null
  const wm = node.getWorldMatrix()
  const count = position.getCount()
  const positions = new Float32Array(count * 3)
  const normals = new Float32Array(count * 3)
  let min = [Infinity, Infinity, Infinity]
  let max = [-Infinity, -Infinity, -Infinity]
  for (let vertex = 0; vertex < count; vertex += 1) {
    const element = position.getElement(vertex, [])
    const x = (wm[0] * element[0] + wm[4] * element[1] + wm[8] * element[2] + wm[12]) / 100
    const y = (wm[1] * element[0] + wm[5] * element[1] + wm[9] * element[2] + wm[13]) / 100
    const z = (wm[2] * element[0] + wm[6] * element[1] + wm[10] * element[2] + wm[14]) / 100
    positions[vertex * 3] = x
    positions[vertex * 3 + 1] = y
    positions[vertex * 3 + 2] = z
    min = [Math.min(min[0], x), Math.min(min[1], y), Math.min(min[2], z)]
    max = [Math.max(max[0], x), Math.max(max[1], y), Math.max(max[2], z)]
    let nx = 0
    let ny = 1
    let nz = 0
    if (normal) {
      const raw = normal.getElement(vertex, [])
      nx = wm[0] * raw[0] + wm[4] * raw[1] + wm[8] * raw[2]
      ny = wm[1] * raw[0] + wm[5] * raw[1] + wm[9] * raw[2]
      nz = wm[2] * raw[0] + wm[6] * raw[1] + wm[10] * raw[2]
      const length = Math.hypot(nx, ny, nz) || 1
      nx /= length
      ny /= length
      nz /= length
    }
    normals[vertex * 3] = nx
    normals[vertex * 3 + 1] = ny
    normals[vertex * 3 + 2] = nz
  }
  const thin = Math.min(max[0] - min[0], max[1] - min[1], max[2] - min[2])
  if (thin < 0.0015) return null
  let indices
  if (index) {
    indices = new Uint32Array(index.getCount())
    for (let cursor = 0; cursor < index.getCount(); cursor += 1) indices[cursor] = index.getScalar(cursor)
  } else {
    indices = new Uint32Array(count)
    for (let cursor = 0; cursor < count; cursor += 1) indices[cursor] = cursor
  }
  return { positions, normals, indices }
}

async function main() {
  execFileSync('assimp', ['export', await sourceFbx(), CONVERTED, '-fglb2'], { stdio: 'inherit' })
  const sourceIo = new NodeIO()
  const source = await sourceIo.read(CONVERTED)
  const document = new Document()
  const buffer = document.createBuffer()
  const scene = document.createScene()
  const group = document.createNode('Lymph')
  scene.addChild(group)
  let kept = 0
  for (const node of source.getRoot().listNodes()) {
    const name = node.getName() || ''
    if (!node.getMesh() || !keep(name)) continue
    const geometry = bake(node)
    if (!geometry) continue
    const material = document
      .createMaterial(name)
      .setDoubleSided(true)
      .setMetallicFactor(0)
      .setRoughnessFactor(0.7)
      .setBaseColorFactor(colorFor(name))
    const primitive = document
      .createPrimitive()
      .setAttribute('POSITION', document.createAccessor().setType('VEC3').setArray(geometry.positions).setBuffer(buffer))
      .setAttribute('NORMAL', document.createAccessor().setType('VEC3').setArray(geometry.normals).setBuffer(buffer))
      .setIndices(document.createAccessor().setType('SCALAR').setArray(geometry.indices).setBuffer(buffer))
      .setMaterial(material)
    group.addChild(document.createNode(name).setMesh(document.createMesh(name).addPrimitive(primitive)))
    kept += 1
  }
  if (kept < 50) throw new Error(`Only kept ${kept} lymph meshes`)
  const io = new NodeIO().registerExtensions([KHRDracoMeshCompression]).registerDependencies({
    'draco3d.decoder': await draco3d.createDecoderModule(),
    'draco3d.encoder': await draco3d.createEncoderModule(),
  })
  await document.transform(prune(), draco({ method: 'edgebreaker' }))
  const outPath = resolve(root, 'public/models/hd/lymph.glb')
  await io.write(outPath, document)
  const bytes = readFileSync(outPath)
  console.log('kept', kept)
  console.log('lymph.glb', bytes.length, createHash('sha256').update(bytes).digest('hex'))
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
