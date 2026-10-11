/**
 * Build a Draco GLB for one region from the BodyParts3D 99% OBJ archive.
 *
 * The zip stays in tmp/hd-source (gitignored). Pass its path:
 *   node scripts/build-bp3d-region.mjs heart /tmp/hd-src/isa_BP3D_4.0_obj_99.zip
 *
 * Torso can also merge BodyParts3D 3.0 95% OBJs that the 99% archive lacks.
 * Pass the directory of those files (default /tmp/bp95):
 *   node scripts/build-bp3d-region.mjs torso /tmp/hd-src/partof_BP3D_4.0_obj_99.zip /tmp/bp95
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
  torso: {
    out: 'torso-organs.glb',
    partsFile: 'tmp/hd-source/partof_element_parts.txt',
    zipPrefix: 'partof_BP3D_4.0_obj_99',
    minBytes: 0,
    organs: [
      { name: 'Right lung', sources: ['upper lobe of right lung', 'lower lobe of right lung', 'middle lobe of lung'] },
      { name: 'Left lung', sources: ['upper lobe of left lung', 'lower lobe of left lung'] },
      { name: 'Liver', sources: ['liver'], minBytes: 120000 },
      { name: 'Heart', sources: ['wall of right side of heart', 'wall of left side of heart'] },
      { name: 'Stomach', sources: ['stomach'] },
      { name: 'Left kidney', sources: ['left kidney'] },
      { name: 'Right kidney', sources: ['right kidney'] },
      { name: 'Gallbladder', sources: ['gallbladder'] },
      { name: 'Pancreas', sources: ['pancreas'] },
      { name: 'Small intestine', sources: ['small intestine'] },
      { name: 'Large intestine', sources: ['large intestine'] },
      { name: 'Trachea', sources: ['trachea'] },
      { name: 'Esophagus', sources: ['esophagus'] },
    ],
    // BodyParts3D 3.0 95% surfaces missing from the 99% PART-OF archive.
    // `group` is the parent name the app uses to pick a system. It defaults to the mesh name.
    extras: [
      { name: 'Spleen', file: 'FMA7196.obj', fma: 'FMA7196' },
      { name: 'Urinary bladder', file: 'FMA15900.obj', fma: 'FMA15900' },
      { name: 'Prostate', file: 'FMA9600.obj', fma: 'FMA9600' },
      { name: 'Right testis', file: 'FMA7211.obj', fma: 'FMA7211' },
      { name: 'Left testis', file: 'FMA7212.obj', fma: 'FMA7212' },
      { name: 'Right epididymis', file: 'FMA18256.obj', fma: 'FMA18256' },
      { name: 'Left epididymis', file: 'FMA18257.obj', fma: 'FMA18257' },
      { name: 'Right seminal vesicle', file: 'FMA19387.obj', fma: 'FMA19387' },
      { name: 'Left seminal vesicle', file: 'FMA19388.obj', fma: 'FMA19388' },
      { name: 'Right sternocleidomastoid', file: 'FMA13408.obj', fma: 'FMA13408', group: 'Muscles of head and neck' },
      { name: 'Left sternocleidomastoid', file: 'FMA13409.obj', fma: 'FMA13409', group: 'Muscles of head and neck' },
      { name: 'Right platysma', file: 'FMA45739.obj', fma: 'FMA45739', group: 'Muscles of head and neck' },
      { name: 'Left platysma', file: 'FMA45740.obj', fma: 'FMA45740', group: 'Muscles of head and neck' },
      { name: 'Right temporalis', file: 'FMA49007.obj', fma: 'FMA49007', group: 'Muscles of head and neck' },
      { name: 'Left temporalis', file: 'FMA49008.obj', fma: 'FMA49008', group: 'Muscles of head and neck' },
      { name: 'Superficial part of right masseter', file: 'FMA49001.obj', fma: 'FMA49001', group: 'Muscles of head and neck' },
      { name: 'Superficial part of left masseter', file: 'FMA49002.obj', fma: 'FMA49002', group: 'Muscles of head and neck' },
      { name: 'Deep part of right masseter', file: 'FMA49004.obj', fma: 'FMA49004', group: 'Muscles of head and neck' },
      { name: 'Deep part of left masseter', file: 'FMA49005.obj', fma: 'FMA49005', group: 'Muscles of head and neck' },
      { name: 'Anterior belly of right digastric', file: 'FMA46304.obj', fma: 'FMA46304', group: 'Muscles of head and neck' },
      { name: 'Anterior belly of left digastric', file: 'FMA46305.obj', fma: 'FMA46305', group: 'Muscles of head and neck' },
      { name: 'Posterior belly of right digastric', file: 'FMA46306.obj', fma: 'FMA46306', group: 'Muscles of head and neck' },
      { name: 'Posterior belly of left digastric', file: 'FMA46307.obj', fma: 'FMA46307', group: 'Muscles of head and neck' },
      { name: 'Right sternohyoid', file: 'FMA13346.obj', fma: 'FMA13346', group: 'Muscles of head and neck' },
      { name: 'Left sternohyoid', file: 'FMA13347.obj', fma: 'FMA13347', group: 'Muscles of head and neck' },
      { name: 'Right omohyoid', file: 'FMA13348.obj', fma: 'FMA13348', group: 'Muscles of head and neck' },
      { name: 'Left omohyoid', file: 'FMA13349.obj', fma: 'FMA13349', group: 'Muscles of head and neck' },
      { name: 'Right sternothyroid', file: 'FMA13350.obj', fma: 'FMA13350', group: 'Muscles of head and neck' },
      { name: 'Left sternothyroid', file: 'FMA13351.obj', fma: 'FMA13351', group: 'Muscles of head and neck' },
      { name: 'Right thyrohyoid', file: 'FMA13352.obj', fma: 'FMA13352', group: 'Muscles of head and neck' },
      { name: 'Left thyrohyoid', file: 'FMA13353.obj', fma: 'FMA13353', group: 'Muscles of head and neck' },
      { name: 'Right mylohyoid', file: 'FMA46321.obj', fma: 'FMA46321', group: 'Muscles of head and neck' },
      { name: 'Left mylohyoid', file: 'FMA46322.obj', fma: 'FMA46322', group: 'Muscles of head and neck' },
      { name: 'Right geniohyoid', file: 'FMA46326.obj', fma: 'FMA46326', group: 'Muscles of head and neck' },
      { name: 'Left geniohyoid', file: 'FMA46327.obj', fma: 'FMA46327', group: 'Muscles of head and neck' },
      { name: 'Right stylohyoid', file: 'FMA45826.obj', fma: 'FMA45826', group: 'Muscles of head and neck' },
      { name: 'Left stylohyoid', file: 'FMA45827.obj', fma: 'FMA45827', group: 'Muscles of head and neck' },
      { name: 'Right semispinalis capitis', file: 'FMA22876.obj', fma: 'FMA22876', group: 'Muscles of head and neck' },
      { name: 'Left semispinalis capitis', file: 'FMA22877.obj', fma: 'FMA22877', group: 'Muscles of head and neck' },
      { name: 'Hyoid bone', file: 'FMA52749.obj', fma: 'FMA52749', group: 'Neck bones' },
      { name: 'Thyroid cartilage', file: 'FMA55099.obj', fma: 'FMA55099', group: 'Neck bones' },
      {
        file: 'FMA12513.obj',
        fma: 'FMA12513',
        group: 'Eyes and ears',
        split: [
          { name: 'Left eyeball', side: 1 },
          { name: 'Right eyeball', side: -1 },
        ],
      },
      {
        file: 'FMA52780.obj',
        fma: 'FMA52780',
        group: 'Eyes and ears',
        split: [
          { name: 'Left ear', side: 1 },
          { name: 'Right ear', side: -1 },
        ],
      },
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
  if (group.includes('lung') || group.includes('Trachea')) return [0.86, 0.62, 0.66, 1]
  if (group === 'Liver' || group === 'Gallbladder') return [0.55, 0.22, 0.18, 1]
  if (group === 'Heart') return [0.72, 0.16, 0.2, 1]
  if (group.includes('kidney')) return [0.62, 0.28, 0.3, 1]
  if (group === 'Stomach' || group === 'Esophagus') return [0.8, 0.5, 0.42, 1]
  if (group.includes('intestine')) return [0.78, 0.46, 0.4, 1]
  if (group === 'Pancreas') return [0.84, 0.72, 0.48, 1]
  if (group === 'Spleen') return [0.42, 0.16, 0.28, 1]
  const label = group.toLowerCase()
  if (label.includes('bladder')) return [0.86, 0.72, 0.48, 1]
  if (label.includes('prostate')) return [0.62, 0.34, 0.32, 1]
  if (label.includes('testis')) return [0.9, 0.78, 0.7, 1]
  if (label.includes('epididymis')) return [0.78, 0.58, 0.48, 1]
  if (label.includes('seminal')) return [0.86, 0.74, 0.42, 1]
  if (label === 'hyoid bone' || label === 'thyroid cartilage') return [0.86, 0.8, 0.7, 1]
  if (label.includes('eyeball')) return [0.93, 0.91, 0.86, 1]
  if (label.includes('ear')) return [0.86, 0.64, 0.56, 1]
  if (
    label.includes('sternocleidomastoid') ||
    label.includes('platysma') ||
    label.includes('temporalis') ||
    label.includes('masseter') ||
    label.includes('digastric') ||
    label.includes('hyoid') ||
    label.includes('thyroid') ||
    label.includes('semispinalis')
  ) {
    return [0.74, 0.34, 0.36, 1]
  }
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

const ORGAN_PLACEMENT = {
  // BodyParts3D millimeters (x, y anterior, z superior) onto the Open3Dmodel skeleton frame.
  scale: 0.00102,
  translateY: 0.048774,
  translateZ: -0.100294,
}

function placeOrganVertex(x, y, z) {
  const scale = ORGAN_PLACEMENT.scale
  return [scale * x, scale * z + ORGAN_PLACEMENT.translateY, -scale * y + ORGAN_PLACEMENT.translateZ]
}

function placeOrganNormal(x, y, z) {
  const length = Math.hypot(x, z, -y) || 1
  return [x / length, z / length, -y / length]
}

async function buildMergedOrgans(region, zipPath) {
  const wanted = new Map()
  for (const organ of region.organs) {
    for (const source of organ.sources) wanted.set(source, organ)
  }
  const chosen = new Map()
  const partsPath = resolve(root, region.partsFile)
  for (const line of readFileSync(partsPath, 'utf8').split('\n').slice(1)) {
    if (!line.trim()) continue
    const [fma, name, fileId] = line.split('\t')
    const organ = wanted.get(name.toLowerCase())
    if (!organ || chosen.has(fileId)) continue
    chosen.set(fileId, { fma, name: organ.name, fileId, minBytes: organ.minBytes ?? region.minBytes ?? 0 })
  }
  const listing = execFileSync('unzip', ['-l', zipPath], { maxBuffer: 8 * 1024 * 1024 }).toString('utf8')
  const sizes = new Map()
  for (const line of listing.split('\n')) {
    const match = line.match(/^\s*(\d+)\s+\S+\s+\S+\s+\S+\/(FJ\d+)\.obj/)
    if (match) sizes.set(match[2], Number(match[1]))
  }
  const files = [...chosen.values()].filter((entry) => (sizes.get(entry.fileId) ?? 0) >= entry.minBytes)
  if (!files.length) throw new Error('No organ meshes matched')

  const io = new NodeIO()
    .registerExtensions([KHRDracoMeshCompression])
    .registerDependencies({ 'draco3d.encoder': await draco3d.createEncoderModule() })
  const document = new Document()
  const buffer = document.createBuffer()
  const scene = document.createScene()
  const merged = new Map()
  const fmaIndex = {}

  for (const entry of files) {
    const text = execFileSync('unzip', ['-p', zipPath, `${region.zipPrefix}/${entry.fileId}.obj`], {
      maxBuffer: 32 * 1024 * 1024,
    }).toString('utf8')
    const geometry = parseObj(text)
    if (geometry.positions.length < 9 || geometry.indices.length < 3) continue
    const placed = merged.get(entry.name) ?? {
      positions: [],
      normals: [],
      indices: [],
      fma: entry.fma,
      fileId: entry.fileId,
    }
    const offset = placed.positions.length / 3
    for (let index = 0; index < geometry.positions.length; index += 3) {
      const [x, y, z] = placeOrganVertex(
        geometry.positions[index],
        geometry.positions[index + 1],
        geometry.positions[index + 2],
      )
      placed.positions.push(x, y, z)
      const [nx, ny, nz] = placeOrganNormal(
        geometry.normals[index],
        geometry.normals[index + 1],
        geometry.normals[index + 2],
      )
      placed.normals.push(nx, ny, nz)
    }
    for (const index of geometry.indices) placed.indices.push(index + offset)
    merged.set(entry.name, placed)
    fmaIndex[slug(entry.name)] = { fma: placed.fma, bp3d: placed.fileId, name: entry.name.toLowerCase() }
  }

  function placeExtra(name, geometry, extra, side) {
    const placed = {
      positions: [],
      normals: [],
      indices: [],
      fma: extra.fma,
      fileId: extra.fma,
      group: extra.group || name,
    }
    const used = new Map()
    const take = (vertex) => {
      const known = used.get(vertex)
      if (known !== undefined) return known
      const next = placed.positions.length / 3
      used.set(vertex, next)
      const base = vertex * 3
      const [x, y, z] = placeOrganVertex(geometry.positions[base], geometry.positions[base + 1], geometry.positions[base + 2])
      placed.positions.push(x, y, z)
      const [nx, ny, nz] = placeOrganNormal(geometry.normals[base], geometry.normals[base + 1], geometry.normals[base + 2])
      placed.normals.push(nx, ny, nz)
      return next
    }
    for (let index = 0; index < geometry.indices.length; index += 3) {
      const corners = [geometry.indices[index], geometry.indices[index + 1], geometry.indices[index + 2]]
      if (side) {
        const centroid =
          (geometry.positions[corners[0] * 3] + geometry.positions[corners[1] * 3] + geometry.positions[corners[2] * 3]) / 3
        if (Math.sign(centroid) !== side && centroid !== 0) continue
      }
      placed.indices.push(take(corners[0]), take(corners[1]), take(corners[2]))
    }
    if (placed.indices.length < 3) throw new Error(`Extra mesh ${name} has no triangles on this side`)
    merged.set(name, placed)
    fmaIndex[slug(name)] = { fma: extra.fma, bp3d: extra.fma, name: name.toLowerCase() }
    console.log(`extra ${name} verts ${placed.positions.length / 3}`)
  }

  const extrasDir = process.argv[4] || process.env.BP3D95 || '/tmp/bp95'
  for (const extra of region.extras ?? []) {
    const objPath = resolve(extrasDir, extra.file)
    const text = readFileSync(objPath, 'utf8')
    const geometry = parseObj(text)
    if (geometry.positions.length < 9 || geometry.indices.length < 3) {
      throw new Error(`Extra mesh ${extra.file} has no triangles`)
    }
    if (extra.split) {
      for (const piece of extra.split) placeExtra(piece.name, geometry, extra, piece.side)
    } else {
      placeExtra(extra.name, geometry, extra, 0)
    }
  }

  const parents = new Map()
  for (const [name, geometry] of merged) {
    const material = document
      .createMaterial(name)
      .setDoubleSided(true)
      .setMetallicFactor(0)
      .setRoughnessFactor(0.55)
      .setBaseColorFactor(colorFor(name))
    const groupName = geometry.group || name
    let parent = parents.get(groupName)
    if (!parent) {
      parent = document.createNode(groupName)
      scene.addChild(parent)
      parents.set(groupName, parent)
    }
    const position = document.createAccessor().setType('VEC3').setArray(new Float32Array(geometry.positions)).setBuffer(buffer)
    const normal = document.createAccessor().setType('VEC3').setArray(new Float32Array(geometry.normals)).setBuffer(buffer)
    const index = document.createAccessor().setType('SCALAR').setArray(new Uint32Array(geometry.indices)).setBuffer(buffer)
    const primitive = document
      .createPrimitive()
      .setAttribute('POSITION', position)
      .setAttribute('NORMAL', normal)
      .setIndices(index)
      .setMaterial(material)
    parent.addChild(document.createNode(name).setMesh(document.createMesh(name).addPrimitive(primitive)))
  }

  await document.transform(prune(), draco({ method: 'edgebreaker' }))
  const outDir = resolve(root, 'public/models/hd')
  mkdirSync(outDir, { recursive: true })
  const outPath = resolve(outDir, region.out)
  await io.write(outPath, document)
  const existing = JSON.parse(readFileSync(resolve(outDir, 'fma.json'), 'utf8'))
  writeFileSync(resolve(outDir, 'fma.json'), JSON.stringify({ ...existing, ...fmaIndex }, null, 2))
  console.log(`torso: ${merged.size} organs from ${files.length} files -> ${outPath}`)
}

async function main() {
  const regionId = process.argv[2]
  const zipPath = process.argv[3]
  const region = REGIONS[regionId]
  if (!region || !zipPath) {
    throw new Error('Usage: node scripts/build-bp3d-region.mjs <heart|brain|torso> <zip>')
  }
  if (region.organs) {
    await buildMergedOrgans(region, zipPath)
    return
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
