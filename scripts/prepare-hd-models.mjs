/**
 * Join mesh names to FMA ids and write Draco meshes plus a simpler LOD.
 *
 * Place each upstream archive in tmp/hd-source under the file name below,
 * plus isa_parts_list.txt. Addresses are recorded in ATTRIBUTIONS.md.
 *
 *   npm run models:hd
 *
 * The files under public/models/hd are the ones the app serves.
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { NodeIO } from '@gltf-transform/core'
import { KHRDracoMeshCompression } from '@gltf-transform/extensions'
import { dedup, draco, prune, simplify } from '@gltf-transform/functions'
import draco3d from 'draco3dgltf'
import { MeshoptSimplifier } from 'meshoptimizer'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const cacheDir = resolve(root, 'tmp/hd-source')
const outDir = resolve(root, 'public/models/hd')

const SOURCES = [
  {
    id: 'upper-limb',
    outName: 'upper-limb.glb',
    zipName: 'upper-limb-glb.zip',
    note: 'Upper limb selection model. Right side only; the app mirrors it.',
  },
  {
    id: 'skull',
    outName: 'skull.glb',
    zipName: 'overview-colored-skull-glb.zip',
    note: 'Coloured skull. Bones_right is mirrored at runtime.',
  },
  {
    id: 'lower-limb',
    outName: 'lower-limb.glb',
    zipName: 'lower-limb-glb.zip',
    note: 'Lower limb. Right side only; the app mirrors it. Same frame as the overview skeleton.',
  },
  {
    id: 'torso-muscles',
    outName: 'torso-muscles.glb',
    zipName: 'muscles-thorax-abdomen.glb',
    raw: true,
    note: 'Thorax, abdomen, and back muscles in the overview-skeleton frame. Paired muscles are mirrored at runtime.',
  },
]

const PARTS_FILE = resolve(cacheDir, 'isa_parts_list.txt')

function sha256(buffer) {
  return createHash('sha256').update(buffer).digest('hex')
}

function extractGlb(zipBuffer) {
  const dir = resolve(cacheDir, `unpack-${Date.now()}`)
  mkdirSync(dir, { recursive: true })
  const zipPath = resolve(dir, 'model.zip')
  writeFileSync(zipPath, zipBuffer)
  execFileSync('unzip', ['-o', '-q', zipPath, '-d', dir])
  const glbName = readdirSync(dir).find((name) => name.endsWith('.glb'))
  if (!glbName) throw new Error('Zip did not contain a GLB')
  const bytes = readFileSync(resolve(dir, glbName))
  rmSync(dir, { recursive: true, force: true })
  return bytes
}

function glbNodeNames(bytes) {
  const jsonLength = bytes.readUInt32LE(12)
  const json = JSON.parse(bytes.subarray(20, 20 + jsonLength).toString('utf8'))
  const nodes = json.nodes ?? []
  const names = []
  for (const node of nodes) {
    if (node.mesh == null || !node.name) continue
    const parent = nodes.find((entry) => entry.children?.includes(nodes.indexOf(node)))
    names.push({ name: node.name, group: parent?.name ?? '' })
  }
  return names
}

function normalizeName(value) {
  return value
    .toLowerCase()
    .replace(/\.(r|l)\.?$/i, '')
    .replace(/ (left|right)$/i, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function slug(value) {
  return value
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
}

function parseParts(text) {
  const lines = text.split(/\r?\n/).slice(1)
  const byName = new Map()
  for (const line of lines) {
    if (!line.trim()) continue
    const [fma, bp3d, english] = line.split('\t')
    if (!fma || !english || !fma.startsWith('FMA')) continue
    const key = normalizeName(english)
    if (!key || byName.has(key)) continue
    byName.set(key, { fma, bp3d })
  }
  return byName
}

async function encoder() {
  const io = new NodeIO()
    .registerExtensions([KHRDracoMeshCompression])
    .registerDependencies({
      'draco3d.decoder': await draco3d.createDecoderModule(),
      'draco3d.encoder': await draco3d.createEncoderModule(),
    })
  return io
}

async function writeCompressed(io, document, dest) {
  await document.transform(dedup(), prune(), draco({ method: 'edgebreaker' }))
  await io.write(dest, document)
}

async function main() {
  mkdirSync(cacheDir, { recursive: true })
  mkdirSync(outDir, { recursive: true })
  await MeshoptSimplifier.ready
  const io = await encoder()

  if (!existsSync(PARTS_FILE)) {
    throw new Error(`Missing ${PARTS_FILE}. The upstream address is in ATTRIBUTIONS.md.`)
  }
  const partsText = readFileSync(PARTS_FILE, 'utf8')
  const fmaByName = parseParts(partsText)
  const fmaIndex = {}
  const manifest = []

  const only = new Set(
    (process.env.HD_ONLY ?? '')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
  )
  const sources = only.size ? SOURCES.filter((source) => only.has(source.id)) : SOURCES

  for (const source of sources) {
    process.stdout.write(`Fetching ${source.id}… `)
    const cached = resolve(cacheDir, source.zipName)
    if (!existsSync(cached) || statSync(cached).size <= 1000) {
      throw new Error(`Missing ${cached}. The upstream address is in ATTRIBUTIONS.md.`)
    }
    const zipBytes = readFileSync(cached)
    const original = source.raw ? zipBytes : extractGlb(zipBytes)
    console.log(`${(original.length / 1e6).toFixed(1)} MB unpacked`)

    for (const entry of glbNodeNames(original)) {
      const key = normalizeName(entry.name)
      const hit = fmaByName.get(key)
      if (!hit) continue
      fmaIndex[slug(entry.name)] = { fma: hit.fma, bp3d: hit.bp3d, name: key }
    }

    const crispPath = resolve(outDir, source.outName)
    const document = await io.readBinary(original)
    await writeCompressed(io, document, crispPath)
    let crisp = readFileSync(crispPath)
    if (crisp.length > original.length) {
      crisp = original
      writeFileSync(crispPath, original)
    }

    const lodName = source.outName.replace(/\.glb$/, '.lod.glb')
    const lodPath = resolve(outDir, lodName)
    const lodDocument = await io.readBinary(original)
    await lodDocument.transform(
      dedup(),
      simplify({ simplifier: MeshoptSimplifier, ratio: 0.45, error: 0.01 }),
      prune(),
      draco({ method: 'edgebreaker' }),
    )
    await io.write(lodPath, lodDocument)
    const lod = readFileSync(lodPath)

    manifest.push({
      id: source.id,
      file: `/models/hd/${source.outName}`,
      lodFile: `/models/hd/${lodName}`,
      license: 'CC BY-SA 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
      sha256: sha256(crisp),
      lodSha256: sha256(lod),
      bytes: crisp.length,
      lodBytes: lod.length,
      notes: source.note,
    })
    console.log(
      `  crisp ${(crisp.length / 1e6).toFixed(2)} MB, lod ${(lod.length / 1e6).toFixed(2)} MB`,
    )
  }

  const fmaPath = resolve(outDir, 'fma.json')
  const manifestPath = resolve(outDir, 'manifest.json')
  const previousFma = existsSync(fmaPath) ? JSON.parse(readFileSync(fmaPath, 'utf8')) : {}
  const previousManifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : { models: [] }
  const byId = new Map((previousManifest.models ?? []).map((model) => [model.id, model]))
  for (const model of manifest) byId.set(model.id, model)
  writeFileSync(fmaPath, JSON.stringify({ ...previousFma, ...fmaIndex }, null, 2))
  writeFileSync(
    manifestPath,
    JSON.stringify(
      {
        generatedBy: 'scripts/prepare-hd-models.mjs',
        license: 'CC BY-SA 4.0',
        attribution: 'See ATTRIBUTIONS.md.',
        models: [...byId.values()],
      },
      null,
      2,
    ),
  )
  console.log(`FMA matches: ${Object.keys(fmaIndex).length}`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
