import { Box3, Mesh, Object3D, Quaternion, Vector3 } from 'three'

const box = new Box3()
const center = new Vector3()
const rootCenter = new Vector3()
const decomposed = new Vector3()
const decomposeQuat = new Quaternion()
const decomposeScale = new Vector3()

function localPosition(object: Object3D): Vector3 {
  if (object.matrixAutoUpdate) return object.position.clone()
  object.matrix.decompose(decomposed, decomposeQuat, decomposeScale)
  return decomposed.clone()
}

/**
 * Each FMA or registry part gets one offset, from the body center toward that part.
 * Meshes that share a key move together. The offset is stored in parent-local space.
 */
export function assignExplodeVectors(root: Object3D, keyFor: (mesh: Mesh) => string, origin?: Vector3) {
  root.updateMatrixWorld(true)
  box.setFromObject(root)
  box.getCenter(rootCenter)
  const originPoint = origin ? origin.clone() : rootCenter.clone()

  const groups = new Map<string, Mesh[]>()
  root.traverse((object) => {
    if (!(object as Mesh).isMesh) return
    const mesh = object as Mesh
    const list = groups.get(keyFor(mesh)) ?? []
    list.push(mesh)
    groups.set(keyFor(mesh), list)
  })

  for (const meshes of groups.values()) {
    const accum = new Vector3()
    for (const mesh of meshes) {
      box.setFromObject(mesh)
      box.getCenter(center)
      accum.add(center)
    }
    accum.multiplyScalar(1 / meshes.length)
    const offset = accum.sub(originPoint)
    const length = offset.length()
    if (length < 1e-4) offset.set(0, 0.35, 0)
    else offset.normalize().multiplyScalar(Math.min(1.05, Math.max(0.34, length * 0.9)))

    for (const mesh of meshes) {
      const parent = mesh.parent ?? root
      const start = parent.worldToLocal(originPoint.clone())
      const end = parent.worldToLocal(originPoint.clone().add(offset))
      mesh.userData.restPosition = localPosition(mesh)
      mesh.userData.explodeDir = end.sub(start)
    }
  }
}

export function applyExplode(root: Object3D, amount: number) {
  root.traverse((object) => {
    const mesh = object as Mesh
    if (!mesh.isMesh) return
    const rest = mesh.userData.restPosition as Vector3 | undefined
    const dir = mesh.userData.explodeDir as Vector3 | undefined
    if (!rest || !dir) return
    mesh.position.copy(rest).addScaledVector(dir, amount)
    mesh.updateMatrix()
    mesh.matrixWorldNeedsUpdate = true
  })
}

/** FMA id plus side, otherwise the registry part id. Left and right stay separate. */
export function explodeGroupKey(mesh: Mesh): string {
  const name = mesh.name.toLowerCase()
  const side = /\.l\b|_left| left/.test(name) ? 'l' : /\.r\b|_right| right/.test(name) ? 'r' : 'm'
  const fma = typeof mesh.userData.fma === 'string' ? mesh.userData.fma : ''
  const part = typeof mesh.userData.partId === 'string' ? mesh.userData.partId : mesh.uuid
  return fma ? `${fma}:${side}` : `${part}:${side}`
}
