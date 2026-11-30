import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { Box3, Mesh, Vector3, type Intersection, type Object3D } from 'three'

/** An axis-aligned section of the full-body frame (metres, body standing on y = 0, facing +z). */
export type CropBox = {
  min: [number, number, number]
  max: [number, number, number]
}

/** The active section, shared with code that raycasts outside R3F's event system. */
export const crop = { box: null as Box3 | null }

const scratch = new Box3()
const center = new Vector3()

/** Where a mesh sits at rest, measured the first time the section sees it. */
function restCenter(mesh: Mesh): Vector3 {
  const cached = mesh.userData.cropCenter as Vector3 | undefined
  if (cached) return cached
  mesh.updateWorldMatrix(true, false)
  const geometry = mesh.geometry
  if (!geometry.boundingBox) geometry.computeBoundingBox()
  scratch.copy(geometry.boundingBox!).applyMatrix4(mesh.matrixWorld)
  const value = scratch.getCenter(new Vector3())
  mesh.userData.cropCenter = value
  return value
}

/** True when a mesh was left out of the active section. */
export function croppedOut(object: Object3D): boolean {
  return object.userData.cropOut === true
}

export function keepInsideCrop<T extends Intersection>(hits: T[]): T[] {
  return crop.box ? hits.filter((hit) => !croppedOut(hit.object)) : hits
}

/**
 * Shows one body section of the full-body scene. Each mesh is kept whole or left
 * out by where its centre sits, so organs and bones are never sliced open. The
 * check runs every frame because meshes stream in as the reference models load.
 * A left-out mesh leaves render layer 0, so it is neither drawn nor picked.
 */
export function RegionCrop({ box }: { box: CropBox | null }) {
  const bounds = useMemo(
    () => (box ? new Box3(new Vector3(...box.min), new Vector3(...box.max)) : null),
    // Boxes are module constants in packs.ts, so identity is stable per pack.
    [box],
  )

  useEffect(() => {
    crop.box = bounds
    return () => {
      crop.box = null
    }
  }, [bounds])

  useFrame(({ scene }) => {
    scene.traverse((object) => {
      if (!(object instanceof Mesh)) return
      const out = bounds ? !bounds.containsPoint(center.copy(restCenter(object))) : false
      if (out === croppedOut(object)) return
      object.userData.cropOut = out
      // Layer 0 is what the camera draws and the raycaster hits. Visibility is left to the
      // model components, which use it for layers, sex, and solo.
      if (out) object.layers.disable(0)
      else object.layers.enable(0)
    })
  })

  return null
}
