import {
  Box3,
  BufferGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  type Material,
  Vector3,
} from 'three'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { SystemName } from '../catalog.ts'
import { assignExplodeVectors, explodeGroupKey } from './explode.ts'
import { systemFromGroup } from './groupSystem.ts'
import { BRAIN_FIT, HEART_FIT, SKULL_FIT, SKELETON_FIT, type HdSpec } from './hdManifest.ts'
import { DRACO_DECODER_PATH } from './loader.ts'
import { catalogIdForRegion, humanizeBoneName, leftFacingName, slug } from './names.ts'

const MALE_PELVIS = new Set([
  'bladder',
  'prostate',
  'testis_left',
  'testis_right',
  'epididymis_left',
  'epididymis_right',
  'seminal_vesicle_left',
  'seminal_vesicle_right',
])

export type HdPart = {
  id: string
  name: string
  fma: string | null
  system: SystemName
  catalogId: string | null
  /** Male or female pelvis. Null means the mesh shows for both. */
  sex: 'male' | 'female' | null
  mesh: Mesh
}

export type FmaEntry = { fma: string; bp3d: string; name: string }

const RIGHT_GROUPS = new Set(['Bones_right', 'Cartilages_right'])

let dracoLoader: DRACOLoader | null = null
const sourceCache = new Map<string, Promise<Group>>()
const modelCache = new Map<string, Promise<Group>>()
let fmaCache: Promise<Record<string, FmaEntry>> | null = null

function getDracoLoader(): DRACOLoader {
  if (!dracoLoader) {
    dracoLoader = new DRACOLoader()
    dracoLoader.setDecoderPath(DRACO_DECODER_PATH)
  }
  return dracoLoader
}

function isMesh(object: Object3D): object is Mesh {
  return (object as Mesh).isMesh === true
}

function loadFmaIndex(): Promise<Record<string, FmaEntry>> {
  if (!fmaCache) {
    fmaCache = fetch('/models/hd/fma.json')
      .then((response) => (response.ok ? (response.json() as Promise<Record<string, FmaEntry>>) : {}))
      .catch(() => ({}))
  }
  return fmaCache
}

function fmaFor(index: Record<string, FmaEntry>, name: string): string | null {
  const key = slug(name)
  if (index[key]) return index[key].fma
  const rightKey = key.replace(/_l$/, '_r').replace(/_left$/, '_right')
  return index[rightKey]?.fma ?? null
}

function mirrorGeometryAcrossX(geometry: BufferGeometry) {
  const position = geometry.getAttribute('position')
  for (let index = 0; index < position.count; index += 1) {
    position.setX(index, -position.getX(index))
  }
  position.needsUpdate = true
  const normal = geometry.getAttribute('normal')
  if (normal) {
    for (let index = 0; index < normal.count; index += 1) {
      normal.setX(index, -normal.getX(index))
    }
    normal.needsUpdate = true
  }
  const indices = geometry.getIndex()
  if (!indices) return
  for (let index = 0; index < indices.count; index += 3) {
    const first = indices.getX(index)
    const third = indices.getX(index + 2)
    indices.setX(index, third)
    indices.setX(index + 2, first)
  }
  indices.needsUpdate = true
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
}

function cloneMaterial(material: Material | Material[]): Material | Material[] {
  return Array.isArray(material) ? material.map((entry) => entry.clone()) : material.clone()
}

function underRightGroup(object: Object3D): boolean {
  let current: Object3D | null = object.parent
  while (current) {
    if (RIGHT_GROUPS.has(current.name) || current.name.endsWith('_right')) return true
    current = current.parent
  }
  return false
}

/** Open3Dmodel ships one side. Mirror right-side groups, then any remaining ".r" mesh. */
function mirrorRight(root: Object3D) {
  const groupClones: Object3D[] = []
  for (const child of root.children) {
    if (!RIGHT_GROUPS.has(child.name) && !child.name.endsWith('_right')) continue
    const clone = child.clone(true)
    clone.name = child.name.endsWith('_right') ? child.name.replace(/_right$/, '_left') : leftFacingName(child.name)
    clone.traverse((object) => {
      if (!isMesh(object)) return
      object.geometry = object.geometry.clone()
      mirrorGeometryAcrossX(object.geometry)
      object.material = cloneMaterial(object.material)
      object.name = leftFacingName(object.name)
    })
    groupClones.push(clone)
  }
  for (const clone of groupClones) root.add(clone)

  const meshClones: Mesh[] = []
  root.traverse((object) => {
    if (!isMesh(object) || underRightGroup(object)) return
    if (!/\.r\.?$/i.test(object.name) && !/ right$/i.test(object.name)) return
    meshClones.push(object)
  })
  for (const mesh of meshClones) {
    const copy = mesh.clone()
    copy.geometry = mesh.geometry.clone()
    mirrorGeometryAcrossX(copy.geometry)
    copy.material = cloneMaterial(mesh.material)
    copy.name = leftFacingName(mesh.name)
    mesh.parent?.add(copy)
  }
}

function placeRegion(root: Object3D, height: number, centerY: number) {
  root.position.set(0, 0, 0)
  root.scale.set(1, 1, 1)
  root.updateMatrixWorld(true)
  const box = new Box3().setFromObject(root)
  const size = box.getSize(new Vector3())
  const center = box.getCenter(new Vector3())
  if (size.y <= 1e-6) throw new Error('Region mesh has no height')
  const factor = height / size.y
  root.scale.setScalar(factor)
  root.position.set(-center.x * factor, centerY - center.y * factor, -center.z * factor)
  root.updateMatrixWorld(true)
}

function groupNameOf(object: Object3D): string {
  return object.parent?.name ?? 'Bones'
}

function dropUnlistedGroups(root: Object3D, groups: readonly string[]) {
  const allowed = new Set(groups)
  const drop: Object3D[] = []
  root.traverse((object) => {
    if (!isMesh(object)) return
    if (!allowed.has(object.parent?.name ?? '')) drop.push(object)
  })
  for (const object of drop) object.removeFromParent()
}

function indexParts(root: Object3D, spec: HdSpec, fma: Record<string, FmaEntry>): HdPart[] {
  const parts: HdPart[] = []
  const systems = new Set<SystemName>()
  root.traverse((object) => {
    if (!isMesh(object)) return
    object.material = cloneMaterial(object.material)
    const material = object.material
    const standard = Array.isArray(material) ? material[0] : material
    if (standard instanceof MeshStandardMaterial) {
      object.userData.baseColor = standard.color.clone()
      standard.emissive.set('#000000')
      standard.emissiveIntensity = 0
    }
    const system = systemFromGroup(groupNameOf(object))
    const id = slug(object.name)
    const catalogId = catalogIdForRegion(object.name, spec.catalog ?? (spec.id === 'torso' ? 'full' : spec.id), system)
    const marked = object.userData.sex
    const sex =
      marked === 'female' || marked === 'male' ? marked : catalogId && MALE_PELVIS.has(catalogId) ? 'male' : null
    const part: HdPart = {
      id,
      name: humanizeBoneName(object.name),
      fma: fmaFor(fma, object.name),
      system,
      catalogId,
      sex,
      mesh: object,
    }
    if (sex) object.userData.sex = sex
    object.userData.partId = id
    object.userData.system = system
    object.userData.selectable = true
    if (part.fma) object.userData.fma = part.fma
    if (catalogId) object.userData.catalogId = catalogId
    object.frustumCulled = true
    systems.add(system)
    parts.push(part)
  })
  root.userData.parts = parts
  root.userData.systems = [...systems]
  const explodeOrigin =
    spec.fit === 'skeleton' ? new Vector3(...SKELETON_FIT.explodeOrigin) : undefined
  assignExplodeVectors(root, explodeGroupKey, explodeOrigin)
  return parts
}

function specKey(spec: HdSpec): string {
  return [spec.url, spec.fit ?? 'self', spec.catalog ?? spec.id, (spec.groups ?? []).join('|'), spec.height, spec.centerY].join('::')
}

async function loadSource(url: string): Promise<Group> {
  const cached = sourceCache.get(url)
  if (cached) return cached
  const pending = (async () => {
    const loader = new GLTFLoader()
    loader.setDRACOLoader(getDracoLoader())
    const gltf = await loader.loadAsync(url)
    return gltf.scene
  })().catch((error: unknown) => {
    sourceCache.delete(url)
    throw error
  })
  sourceCache.set(url, pending)
  return pending
}

async function loadOnce(spec: HdSpec): Promise<Group> {
  const [source, fma] = await Promise.all([loadSource(spec.url), loadFmaIndex()])
  const root = source.clone(true)
  mirrorRight(root)
  if (spec.groups) dropUnlistedGroups(root, spec.groups)
  if (spec.rotation) root.rotation.set(spec.rotation[0], spec.rotation[1], spec.rotation[2])
  if (spec.fit === 'skeleton') {
    root.scale.setScalar(SKELETON_FIT.scale)
    root.position.set(SKELETON_FIT.position[0], SKELETON_FIT.position[1], SKELETON_FIT.position[2])
    root.updateMatrixWorld(true)
  } else if (spec.fit === 'skull') {
    root.scale.setScalar(SKULL_FIT.scale)
    root.position.set(SKULL_FIT.position[0], SKULL_FIT.position[1], SKULL_FIT.position[2])
    root.updateMatrixWorld(true)
  } else if (spec.fit === 'heart') {
    root.scale.setScalar(HEART_FIT.scale)
    root.position.set(HEART_FIT.position[0], HEART_FIT.position[1], HEART_FIT.position[2])
    root.updateMatrixWorld(true)
  } else if (spec.fit === 'brain') {
    root.scale.setScalar(BRAIN_FIT.scale)
    root.position.set(BRAIN_FIT.position[0], BRAIN_FIT.position[1], BRAIN_FIT.position[2])
    root.updateMatrixWorld(true)
  } else {
    placeRegion(root, spec.height, spec.centerY)
  }
  indexParts(root, spec, fma)
  root.name = spec.id
  return root
}

export function loadHdModel(spec: HdSpec): Promise<Group> {
  const key = specKey(spec)
  const cached = modelCache.get(key)
  if (cached) return cached
  const pending = loadOnce(spec).catch((error: unknown) => {
    modelCache.delete(key)
    throw error
  })
  modelCache.set(key, pending)
  return pending
}
