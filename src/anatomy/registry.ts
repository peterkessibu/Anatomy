import { Mesh, type Object3D } from 'three'
import labelOverrides from './labels.json'
import { catalogIdFor, humanizeBoneName, leftFacingName, slug } from './names.ts'

const labels: Record<string, string> = labelOverrides

export type AnatomySystem = 'bone' | 'cartilage'

export type AnatomyPart = {
  id: string
  name: string
  system: AnatomySystem
  group: string
  parentId: string | null
  nodeName: string
  catalogId: string | null
  mesh: Mesh | null
}

export type AnatomyRegistry = {
  parts: AnatomyPart[]
  byId: Record<string, AnatomyPart>
  byCatalogId: Record<string, string[]>
}

const GROUP_LABELS: Record<string, string> = {
  Bones: 'Bones',
  Bones_right: 'Bones (right)',
  Bones_left: 'Bones (left)',
  Cartilages_right: 'Cartilages (right)',
  Cartilages_left: 'Cartilages (left)',
}

function isMesh(object: Object3D): object is Mesh {
  return (object as Mesh).isMesh === true
}

function systemFor(groupName: string): AnatomySystem {
  return groupName.startsWith('Cartilage') ? 'cartilage' : 'bone'
}

/** Bilateral groups are mirrored at load time. Side comes from that group, not the sanitized mesh name. */
function sideOf(object: Object3D): 'left' | 'right' | 'mid' {
  let current: Object3D | null = object
  while (current) {
    if (current.name === 'Bones_left' || current.name === 'Cartilages_left') return 'left'
    if (current.name === 'Bones_right' || current.name === 'Cartilages_right') return 'right'
    current = current.parent
  }
  return 'mid'
}

function originalName(object: Object3D): string {
  const raw = object.userData.name
  if (typeof raw === 'string' && raw.length > 0) return raw
  return object.name
}

function sourceName(object: Object3D): string {
  const original = originalName(object)
  return sideOf(object) === 'left' ? leftFacingName(original) : original
}

function displayName(id: string, source: string): string {
  return labels[id] ?? humanizeBoneName(source)
}

export function readRegistry(root: Object3D): AnatomyRegistry | null {
  const registry = root.userData.registry as AnatomyRegistry | undefined
  if (!registry || !Array.isArray(registry.parts)) return null
  return registry
}

/** Catalog of every mesh in the loaded skeleton, plus the group nodes that parent them. */
export function buildRegistry(root: Object3D): AnatomyRegistry {
  const parts: AnatomyPart[] = []
  const byId: Record<string, AnatomyPart> = {}
  const byCatalogId: Record<string, string[]> = {}

  const add = (part: AnatomyPart) => {
    byId[part.id] = part
    parts.push(part)
    if (part.mesh && part.catalogId) {
      const list = byCatalogId[part.catalogId] ?? []
      list.push(part.id)
      byCatalogId[part.catalogId] = list
    }
  }

  for (const child of root.children) {
    if (isMesh(child) || !GROUP_LABELS[child.name]) continue
    add({
      id: slug(child.name),
      name: GROUP_LABELS[child.name],
      system: systemFor(child.name),
      group: child.name,
      parentId: null,
      nodeName: child.name,
      catalogId: null,
      mesh: null,
    })
  }

  root.traverse((object) => {
    if (!isMesh(object)) return
    const source = sourceName(object)
    let id = slug(source)
    if (byId[id]) id = `${id}_${parts.length}`
    const groupName = object.parent?.name ?? 'Bones'
    const parentId = object.parent && byId[slug(object.parent.name)] ? slug(object.parent.name) : null
    const catalogId = catalogIdFor(source)
    object.userData.partId = id
    object.userData.selectable = true
    if (catalogId) object.userData.catalogId = catalogId
    add({
      id,
      name: displayName(id, source),
      system: systemFor(groupName),
      group: groupName,
      parentId,
      nodeName: object.name,
      catalogId,
      mesh: object,
    })
  })

  const registry = { parts, byId, byCatalogId }
  root.userData.registry = registry
  return registry
}
