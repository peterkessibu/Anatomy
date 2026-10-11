import {
  Box3,
  BufferGeometry,
  FrontSide,
  Group,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Vector3,
  type Material,
  type Texture,
} from 'three'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { assignExplodeVectors, explodeGroupKey } from './explode.ts'
import { buildRegistry } from './registry.ts'

/** Served from public/models. Recorded in public/models/manifest.json. */
export const SKELETON_MODEL_URL = '/models/skeleton.glb'
export const DRACO_DECODER_PATH = '/draco/'

const TARGET_HEIGHT = 1.8
const BONE_COLOR = '#e8dcc8'
const RIGHT_GROUPS = new Set(['Bones_right', 'Cartilages_right'])

const boneMaterial = new MeshStandardMaterial({
  color: BONE_COLOR,
  roughness: 0.6,
  metalness: 0,
  side: FrontSide,
})

let dracoLoader: DRACOLoader | null = null
let skeletonPromise: Promise<Group> | null = null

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

function leftName(name: string): string {
  return name.replace(/_right$/, '_left').replace(/\.r\.?$/, '.l').replace(/ right$/, ' left')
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
  if (!indices) throw new Error('Skeleton mesh is missing an index buffer')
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

/** Open3Dmodel ships midline bones plus the right side. Mirror across X, matching their viewer. */
function mirrorRightSide(root: Object3D) {
  const clones: Object3D[] = []
  for (const child of root.children) {
    if (!RIGHT_GROUPS.has(child.name)) continue
    const clone = child.clone(true)
    clone.name = leftName(child.name)
    clone.traverse((object) => {
      if (!isMesh(object)) return
      object.geometry = object.geometry.clone()
      mirrorGeometryAcrossX(object.geometry)
      // GLTFLoader strips the ".r" side marker, so mark the mirrored copy explicitly.
      object.name = `${object.name}_left`
    })
    clones.push(clone)
  }
  for (const clone of clones) root.add(clone)
}

function collectTextures(material: Material, textures: Set<Texture>) {
  const record = material as unknown as Record<string, unknown>
  for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap']) {
    const texture = record[key]
    if (texture && typeof texture === 'object' && 'isTexture' in texture) textures.add(texture as Texture)
  }
}

function applyBoneMaterial(root: Object3D) {
  const retired = new Set<Material>()
  const textures = new Set<Texture>()
  root.traverse((object) => {
    if (!isMesh(object)) return
    const current = object.material
    const list = Array.isArray(current) ? current : [current]
    for (const entry of list) {
      retired.add(entry)
      collectTextures(entry, textures)
    }
    const material = boneMaterial.clone()
    material.emissive.set('#000000')
    material.emissiveIntensity = 0
    object.material = material
    object.frustumCulled = true
    object.castShadow = false
    object.receiveShadow = false
  })
  for (const texture of textures) texture.dispose()
  for (const material of retired) material.dispose()
}

/** Height 1.8, feet on y = 0, XZ centered on the origin. */
export function placeSkeleton(root: Object3D) {
  root.position.set(0, 0, 0)
  root.scale.set(1, 1, 1)
  root.updateMatrixWorld(true)
  const box = new Box3().setFromObject(root)
  const size = box.getSize(new Vector3())
  const center = box.getCenter(new Vector3())
  if (size.y <= 1e-6) throw new Error('Skeleton mesh has no height')
  const factor = TARGET_HEIGHT / size.y
  root.scale.setScalar(factor)
  root.position.set(-center.x * factor, -box.min.y * factor, -center.z * factor)
  root.updateMatrixWorld(true)
}

async function loadSkeletonOnce(): Promise<Group> {
  const loader = new GLTFLoader()
  loader.setDRACOLoader(getDracoLoader())
  try {
    const gltf = await loader.loadAsync(SKELETON_MODEL_URL)
    const root = gltf.scene
    mirrorRightSide(root)
    applyBoneMaterial(root)
    placeSkeleton(root)
    buildRegistry(root)
    assignExplodeVectors(root, explodeGroupKey)
    root.name = 'skeleton'
    return root
  } catch (error) {
    const failure = new Error(`Failed to load skeleton model at ${SKELETON_MODEL_URL}`)
    failure.cause = error
    throw failure
  }
}

export function loadSkeleton(): Promise<Group> {
  if (!skeletonPromise) {
    skeletonPromise = loadSkeletonOnce().catch((error: unknown) => {
      skeletonPromise = null
      throw error
    })
  }
  return skeletonPromise
}
