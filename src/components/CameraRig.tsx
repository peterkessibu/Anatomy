import { useThree } from '@react-three/fiber'
import { useEffect } from 'react'
import type { RefObject } from 'react'
import { Spherical, Vector3 } from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { bridge } from '../lib/bridge.ts'

type CameraRigProps = {
  controlsRef: RefObject<OrbitControlsImpl | null>
  resetToken: number
}

const HOME_POSITION = new Vector3(0.62, 1.42, 2.7)
const HOME_TARGET = new Vector3(0, 1.15, 0)
const spherical = new Spherical()
const offset = new Vector3()

export function CameraRig({ controlsRef, resetToken }: CameraRigProps) {
  const camera = useThree((state) => state.camera)

  useEffect(() => {
    const controls = controlsRef.current
    if (!controls) return
    camera.position.copy(HOME_POSITION)
    controls.target.copy(HOME_TARGET)
    controls.update()
  }, [camera, controlsRef, resetToken])

  useEffect(() => {
    const apply = (mutate: (radiusScale: number, theta: number, phi: number) => void) => {
      const controls = controlsRef.current
      if (!controls) return
      offset.copy(camera.position).sub(controls.target)
      spherical.setFromVector3(offset)
      mutate(spherical.radius, spherical.theta, spherical.phi)
      spherical.phi = Math.max(0.35, Math.min(Math.PI - 0.35, spherical.phi))
      spherical.radius = Math.max(1.25, Math.min(6.2, spherical.radius))
      offset.setFromSpherical(spherical)
      camera.position.copy(controls.target).add(offset)
      camera.lookAt(controls.target)
      controls.update()
    }

    bridge.orbit = (dx, dy) => {
      apply((_radius, theta, phi) => {
        spherical.theta = theta - dx * 14
        spherical.phi = phi + dy * 9
      })
    }
    bridge.zoom = (delta) => {
      apply((radius) => {
        spherical.radius = radius * Math.exp(-delta * 1.6)
      })
    }
    return () => {
      bridge.orbit = null
      bridge.zoom = null
    }
  }, [camera, controlsRef])

  return null
}
