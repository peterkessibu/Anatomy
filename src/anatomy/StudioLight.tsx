import { useThree } from '@react-three/fiber'
import { useLayoutEffect } from 'react'
import { PMREMGenerator, type Mesh, type Object3D } from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

function disposeObject(object: Object3D) {
  const mesh = object as Mesh
  if (!mesh.isMesh) return
  mesh.geometry.dispose()
  const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
  for (const material of materials) material.dispose()
}

/** Image-based lighting from three's RoomEnvironment. Leaves the solid backdrop in place. */
export function StudioLight() {
  const gl = useThree((state) => state.gl)
  const scene = useThree((state) => state.scene)

  useLayoutEffect(() => {
    const pmrem = new PMREMGenerator(gl)
    const room = new RoomEnvironment()
    const target = pmrem.fromScene(room, 0.04)
    scene.environment = target.texture
    scene.environmentIntensity = 0.45
    room.traverse(disposeObject)
    return () => {
      if (scene.environment === target.texture) scene.environment = null
      target.texture.dispose()
      pmrem.dispose()
    }
  }, [gl, scene])

  return null
}
