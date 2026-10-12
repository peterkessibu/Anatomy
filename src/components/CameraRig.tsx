import { useThree } from '@react-three/fiber'
import { useEffect } from 'react'
import type { RefObject } from 'react'
import { Spherical, Vector3 } from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { bridge } from '../lib/bridge.ts'
import type { CameraFrame } from '../lib/packs.ts'

type CameraRigProps = {
  controlsRef: RefObject<OrbitControlsImpl | null>
  resetToken: number
  frame: CameraFrame
}

const home = new Vector3()
const look = new Vector3()
const spherical = new Spherical()
const offset = new Vector3()

export function CameraRig({ controlsRef, resetToken, frame }: CameraRigProps) {
  const camera = useThree((state) => state.camera)

  useEffect(() => {
    const controls = controlsRef.current
    if (!controls) return
    home.set(frame.position[0], frame.position[1], frame.position[2])
    look.set(frame.target[0], frame.target[1], frame.target[2])
    camera.position.copy(home)
    controls.target.copy(look)
    controls.minDistance = frame.minDistance
    controls.maxDistance = frame.maxDistance
    controls.update()
  }, [camera, controlsRef, frame, resetToken])

  useEffect(() => {
    const apply = (mutate: (radiusScale: number, theta: number, phi: number) => void) => {
      const controls = controlsRef.current
      if (!controls) return
      offset.copy(camera.position).sub(controls.target)
      spherical.setFromVector3(offset)
      mutate(spherical.radius, spherical.theta, spherical.phi)
      spherical.phi = Math.max(0.35, Math.min(Math.PI - 0.35, spherical.phi))
      spherical.radius = Math.max(frame.minDistance, Math.min(frame.maxDistance, spherical.radius))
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
    bridge.dolly = (delta) => {
      apply((radius) => {
        spherical.radius = radius * Math.exp(delta * 1.5)
      })
    }
    bridge.twist = (delta) => {
      apply((_radius, theta, phi) => {
        spherical.theta = theta + delta
        spherical.phi = phi
      })
    }
    return () => {
      bridge.orbit = null
      bridge.zoom = null
      bridge.dolly = null
      bridge.twist = null
    }
  }, [camera, controlsRef, frame.maxDistance, frame.minDistance])

  return null
}
