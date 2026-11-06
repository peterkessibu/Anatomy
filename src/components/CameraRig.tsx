import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'
import { Box3, Mesh, Spherical, Vector3 } from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { bridge } from '../lib/bridge.ts'
import type { CameraFrame } from '../lib/packs.ts'
import type { ZoomLink } from './ZoomBar.tsx'

type CameraRigProps = {
  controlsRef: RefObject<OrbitControlsImpl | null>
  resetToken: number
  frame: CameraFrame
  zoomLink?: RefObject<ZoomLink>
}

const home = new Vector3()
const look = new Vector3()
const spherical = new Spherical()
const offset = new Vector3()
const focusBox = new Box3()
const focusCenter = new Vector3()
const focusGoal = new Vector3()

type FocusJob = { id: string; until: number; offset: Vector3 | null }

export function CameraRig({ controlsRef, resetToken, frame, zoomLink }: CameraRigProps) {
  const camera = useThree((state) => state.camera)
  const scene = useThree((state) => state.scene)
  const focusJob = useRef<FocusJob | null>(null)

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
    bridge.focus = (id) => {
      focusJob.current = { id, until: performance.now() + 1600, offset: null }
    }
    const link = zoomLink?.current
    if (link) {
      link.set = (distance) => {
        focusJob.current = null
        apply(() => {
          spherical.radius = distance
        })
      }
    }
    return () => {
      if (link) link.set = null
      bridge.orbit = null
      bridge.zoom = null
      bridge.dolly = null
      bridge.twist = null
      bridge.focus = null
    }
  }, [camera, controlsRef, frame.maxDistance, frame.minDistance, zoomLink])

  useFrame(() => {
    const job = focusJob.current
    const controls = controlsRef.current
    if (controls) zoomLink?.current.report?.(camera.position.distanceTo(controls.target))
    if (!job || !controls) return
    if (performance.now() > job.until) {
      focusJob.current = null
      return
    }
    focusBox.makeEmpty()
    scene.traverse((object) => {
      if (!(object instanceof Mesh) || !object.visible) return
      const catalog = object.userData.catalogId
      if (catalog !== job.id && object.name !== job.id) return
      focusBox.expandByObject(object)
    })
    if (focusBox.isEmpty()) return
    focusBox.getCenter(focusCenter)
    if (!job.offset) {
      const distance = Math.min(Math.max(offset.copy(camera.position).sub(controls.target).length(), frame.minDistance), Math.max(frame.minDistance * 2.4, 1.8))
      job.offset = offset.clone()
      if (job.offset.lengthSq() < 1e-6) job.offset.set(0.4, 0.3, 1.2)
      job.offset.setLength(distance)
    }
    focusGoal.copy(focusCenter).add(job.offset)
    controls.target.lerp(focusCenter, 0.16)
    camera.position.lerp(focusGoal, 0.16)
    camera.lookAt(controls.target)
    controls.update()
  })

  return null
}
