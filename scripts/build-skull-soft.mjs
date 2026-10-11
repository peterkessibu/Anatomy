/**
 * Copy the head and neck meshes into the coloured skull's coordinate frame.
 *
 * Those meshes already sit in the overview-skeleton frame, and the coloured
 * skull bones are the same shapes in that frame. The skull pack fits the bone
 * file on its own. This file is loaded with that same fit, so the eyes, ears,
 * neck muscles, hyoid, and thyroid cartilage stay on the skull.
 *
 *   node scripts/build-skull-soft.mjs
 */
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { Document, NodeIO } from '@gltf-transform/core'
import { KHRDracoMeshCompression } from '@gltf-transform/extensions'
import { copyToDocument, draco, prune } from '@gltf-transform/functions'
import draco3d from 'draco3dgltf'

const root = resolve(import.meta.dirname, '..')
const GROUPS = ['Muscles of head and neck', 'Neck bones', 'Eyes and ears']

async function main() {
  const io = new NodeIO().registerExtensions([KHRDracoMeshCompression]).registerDependencies({
    'draco3d.decoder': await draco3d.createDecoderModule(),
    'draco3d.encoder': await draco3d.createEncoderModule(),
  })
  const source = await io.read(resolve(root, 'public/models/hd/torso-organs.glb'))
  const document = new Document()
  const scene = document.createScene('Skull soft tissue')
  const groups = new Map()
  for (const name of GROUPS) {
    const group = document.createNode(name)
    scene.addChild(group)
    groups.set(name, group)
  }

  const meshes = source.getRoot().listNodes().filter((node) => {
    const parent = node.getParentNode()?.getName()
    return node.getMesh() && GROUPS.includes(parent)
  })
  const copied = copyToDocument(document, source, meshes)
  for (const node of meshes) {
    const parent = node.getParentNode().getName()
    const clone = copied.get(node)
    clone.setTranslation([0, 0, 0])
    clone.setRotation([0, 0, 0, 1])
    clone.setScale([1, 1, 1])
    groups.get(parent).addChild(clone)
  }
  console.log('meshes', meshes.length)

  await document.transform(prune(), draco({ method: 'edgebreaker' }))
  const outPath = resolve(root, 'public/models/hd/skull-soft.glb')
  await io.write(outPath, document)
  const bytes = readFileSync(outPath)
  console.log('wrote', outPath, bytes.length, createHash('sha256').update(bytes).digest('hex'))
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
