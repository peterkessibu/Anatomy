/**
 * Build a Draco GLB for one region from the BodyParts3D 99% OBJ archive.
 *
 * The zip stays in tmp/hd-source (gitignored). Pass its path:
 *   node scripts/build-bp3d-region.mjs heart /tmp/hd-src/isa_BP3D_4.0_obj_99.zip
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Document, NodeIO } from '@gltf-transform/core'
import { KHRDracoMeshCompression } from '@gltf-transform/extensions'
import { draco, prune } from '@gltf-transform/functions'
import draco3d from 'draco3dgltf'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const partsPath = resolve(root, 'tmp/hd-source/isa_element_parts.txt')

const REGIONS = {
  heart: {
    out: 'heart.glb',
    include: [
      'wall of right atrium',
      'wall of left atrium',
      'cavity of right atrium',
      'cavity of left atrium',
      'cavity of right ventricle',
      'cavity of left ventricle',
      'region of wall of heart',
      'anterior papillary muscle of right ventricle',
      'posterior papillary muscle of right ventricle',
      'septal papillary muscle of right ventricle',
      'region of papillary muscle of left ventricle',
      'anterior leaflet of mitral valve',
      'posterior leaflet of mitral valve',
      'leaflet of mitral valve',
      'anterior leaflet of tricuspid valve',
      'posterior leaflet of tricuspid valve',
      'septal leaflet of tricuspid valve',
      'leaflet of tricuspid valve',
      'cusp of aortic valve',
      'anterior cusp of aortic valve',
      'right posterior cusp of aortic valve',
      'left posterior cusp of aortic valve',
      'cusp of pulmonary valve',
      'left anterior cusp of pulmonary valve',
      'right anterior cusp of pulmonary valve',
      'posterior cusp of pulmonary valve',
      'ascending aorta',
      'arch of aorta',
      'pulmonary trunk',
      'superior vena cava',
      'inferior vena cava',
      'coronary sinus',
      'trunk of right coronary artery',
      'trunk of left coronary artery',
      'circumflex branch of left coronary artery',
      'trunk of anterior interventricular branch of left coronary artery',
      'posterior interventricular branch of right coronary artery',
      'marginal branch of right coronary artery',
      'posterior vein of left ventricle',
    ],
  },
  brain: {
    out: 'brain.glb',
    include: [
      'cerebellum',
      'pons',
      'midbrain',
      'medulla oblongata',
      'corpus callosum',
      'occipital lobe',
      'left occipital lobe',
      'right occipital lobe',
      'insula',
      'left insula',
      'right insula',
      'inferior frontal gyrus',
      'middle frontal gyrus',
      'superior frontal gyrus',
      'left inferior frontal gyrus',
      'right inferior frontal gyrus',
      'left middle frontal gyrus',
      'right middle frontal gyrus',
      'left superior frontal gyrus',
      'right superior frontal gyrus',
      'precentral gyrus',
      'left precentral gyrus',
      'right precentral gyrus',
      'postcentral gyrus',
      'left postcentral gyrus',
      'right postcentral gyrus',
      'superior parietal lobule',
      'left superior parietal lobule',
      'right superior parietal lobule',
      'angular gyrus',
      'left angular gyrus',
      'right angular gyrus',
      'middle temporal gyrus',
      'left middle temporal gyrus',
      'right middle temporal gyrus',
      'inferior temporal gyrus',
      'left inferior temporal gyrus',
      'right inferior temporal gyrus',
      'anterior part of superior temporal gyrus',
      'posterior part of superior temporal gyrus',
      'anterior part of left superior temporal gyrus',
      'anterior part of right superior temporal gyrus',
      'posterior part of left superior temporal gyrus',
      'posterior part of right superior temporal gyrus',
      'white matter of left cerebral hemisphere',
      'white matter of right cerebral hemisphere',
      'thalamus',
      'left thalamus',
      'right thalamus',
      'hypothalamus',
      'lateral ventricle',
      'left lateral ventricle',
      'right lateral ventricle',
      'third ventricle',
      'fourth ventricle',
      'optic nerve',
      'left optic nerve',
      'right optic nerve',
    ],
  },
}

function brainGroup(name) {
  const value = name.toLowerCase()
  if (value.includes('ventricle')) return 'Ventricles'
  if (value.includes('optic') || value.includes('corpus callosum')) return 'Nerves'
  if (value.includes('cerebell')) return 'Cerebellum'
  if (value.includes('pons') || value.includes('midbrain') || value.includes('medulla')) return 'Brainstem'
  return 'Cerebrum'
}

function groupFor(name, regionId) {
  if (regionId === 'brain') return brainGroup(name)
  const value = name.toLowerCase()
  if (value.includes('valve') || value.includes('leaflet') || value.includes('cusp')) return 'Valves'
  if (value.includes('vein') || value.includes('vena') || value.includes('sinus')) return 'Veins'
  if (value.includes('arter') || value.includes('aorta') || value.includes('trunk') || value.includes('circumflex') || value.includes('interventricular') || value.includes('marginal')) {
    return 'Arteries'
  }
  return 'Chambers'
}

function colorFor(group) {
  if (group === 'Valves') return [0.93, 0.86, 0.72, 1]
  if (group === 'Veins') return [0.25, 0.38, 0.72, 1]
  if (group === 'Arteries') return [0.72, 0.2, 0.22, 1]
  if (group === 'Cerebellum') return [0.72, 0.45, 0.48, 1]
  if (group === 'Brainstem') return [0.62, 0.4, 0.42, 1]
  if (group === 'Ventricles') return [0.55, 0.72, 0.82, 1]
  if (group === 'Nerves') return [0.86, 0.75, 0.28, 1]
  if (group === 'Cerebrum') return [0.84, 0.62, 0.62, 1]
  return [0.76, 0.28, 0.3, 1]
}

function parseObj(text) {
  const positions = []
  const indices = []
  for (const line of text.split('\n')) {
    if (line.startsWith('v ')) {
      const [, x, y, z] = line.trim().split(/\s+/)
      positions.push(Number(x), Number(y), Number(z))
    } else if (line.startsWith('f ')) {
      const corners = line
        .trim()
        .split(/\s+/)
        .slice(1)
        .map((token) => Number.parseInt(token.split('/')[0], 10) - 1)
      for (let index = 1; index < corners.length - 1; index += 1) {
        indices.push(corners[0], corners[index], corners[index + 1])
      }
    }
  }
  const normals = new Float32Array(positions.length)
  for (let index = 0; index < indices.length; index += 3) {
    const a = indices[index] * 3
    const b = indices[index + 1] * 3
    const c = indices[index + 2] * 3
    const abx = positions[b] - positions[a]
    const aby = positions[b + 1] - positions[a + 1]
    const abz = positions[b + 2] - positions[a + 2]
    const acx = positions[c] - positions[a]
    const acy = positions[c + 1] - positions[a + 1]
    const acz = positions[c + 2] - positions[a + 2]
    const nx = aby * acz - abz * acy
    const ny = abz * acx - abx * acz
    const nz = abx * acy - aby * acx
    for (const vertex of [a, b, c]) {
      normals[vertex] += nx
      normals[vertex + 1] += ny
      normals[vertex + 2] += nz
    }
  }
  for (let index = 0; index < normals.length; index += 3) {
    const length = Math.hypot(normals[index], normals[index + 1], normals[index + 2]) || 1
    normals[index] /= length
    normals[index + 1] /= length
    normals[index + 2] /= length
  }
  return { positions: new Float32Array(positions), normals, indices: new Uint32Array(indices) }
}

function slug(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
}

async function main() {
  const regionId = process.argv[2]
  const zipPath = process.argv[3]
  const region = REGIONS[regionId]
  if (!region || !zipPath) {
    throw new Error('Usage: node scripts/build-bp3d-region.mjs <heart|brain> <zip>')
  }
  const wanted = new Set(region.include)
  const matches = []
  for (const line of readFileSync(partsPath, 'utf8').split('\n').slice(1)) {
    if (!line.trim()) continue
    const [fma, name, fileId] = line.split('\t')
    if (!wanted.has(name.toLowerCase())) continue
    matches.push({ fma, name, fileId, sided: /^(left|right) /i.test(name) })
  }
  matches.sort((a, b) => Number(b.sided) - Number(a.sided))
  const seenFiles = new Set()
  const files = []
  for (const entry of matches) {
    if (seenFiles.has(entry.fileId)) continue
    seenFiles.add(entry.fileId)
    files.push(entry)
  }
  if (!files.length) throw new Error(`No BodyParts3D files matched ${regionId}`)

  const io = new NodeIO()
    .registerExtensions([KHRDracoMeshCompression])
    .registerDependencies({ 'draco3d.encoder': await draco3d.createEncoderModule() })
  const document = new Document()
  const buffer = document.createBuffer()
  const scene = document.createScene()
  const groups = new Map()
  const parents = new Map()
  const fmaIndex = {}

  for (const entry of files) {
    const text = execFileSync('unzip', ['-p', zipPath, `isa_BP3D_4.0_obj_99/${entry.fileId}.obj`], {
      maxBuffer: 32 * 1024 * 1024,
    }).toString('utf8')
    const geometry = parseObj(text)
    if (geometry.positions.length < 9 || geometry.indices.length < 3) continue
    const groupName = groupFor(entry.name, regionId)
    let material = groups.get(groupName)
    if (!material) {
      material = document
        .createMaterial(groupName)
        .setDoubleSided(true)
        .setMetallicFactor(0)
        .setRoughnessFactor(0.55)
        .setBaseColorFactor(colorFor(groupName))
      groups.set(groupName, material)
      const group = document.createNode(groupName)
      scene.addChild(group)
      parents.set(groupName, group)
    }
    const parent = parents.get(groupName)
    const position = document.createAccessor().setType('VEC3').setArray(geometry.positions).setBuffer(buffer)
    const normal = document.createAccessor().setType('VEC3').setArray(geometry.normals).setBuffer(buffer)
    const index = document.createAccessor().setType('SCALAR').setArray(geometry.indices).setBuffer(buffer)
    const primitive = document
      .createPrimitive()
      .setAttribute('POSITION', position)
      .setAttribute('NORMAL', normal)
      .setIndices(index)
      .setMaterial(groups.get(groupName))
    const mesh = document.createMesh(entry.name).addPrimitive(primitive)
    parent.addChild(document.createNode(entry.name).setMesh(mesh))
    fmaIndex[slug(entry.name)] = { fma: entry.fma, bp3d: entry.fileId, name: entry.name.toLowerCase() }
  }

  await document.transform(prune(), draco({ method: 'edgebreaker' }))
  const outDir = resolve(root, 'public/models/hd')
  mkdirSync(outDir, { recursive: true })
  const outPath = resolve(outDir, region.out)
  await io.write(outPath, document)
  const existing = JSON.parse(readFileSync(resolve(outDir, 'fma.json'), 'utf8'))
  writeFileSync(resolve(outDir, 'fma.json'), JSON.stringify({ ...existing, ...fmaIndex }, null, 2))
  console.log(`${regionId}: ${files.length} meshes -> ${outPath}`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
