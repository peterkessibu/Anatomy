import { Html, useGLTF } from '@react-three/drei'
import { useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { Color, Mesh, MeshStandardMaterial, type Object3D, Vector3 } from 'three'
import { catalogById } from '../catalog.ts'
import { bridge } from '../lib/bridge.ts'

type AnatomyModelProps = {
  explode: number
  highlightId: string | null
  highlightColor: string
  interactive: boolean
  labelFor: (id: string) => string | null
  onSelect: (id: string) => void
}

type LabelAnchor = {
  text: string
  position: [number, number, number]
}

function isMesh(object: Object3D): object is Mesh {
  return (object as Mesh).isMesh === true
}

export function AnatomyModel({
  explode,
  highlightId,
  highlightColor,
  interactive,
  labelFor,
  onSelect,
}: AnatomyModelProps) {
  const { scene } = useGLTF('/models/schematic-anatomy.glb')
  const cloned = useMemo(() => {
    const next = scene.clone(true)
    next.traverse((object) => {
      if (!isMesh(object)) return
      const material = object.material
      if (Array.isArray(material)) {
        object.material = material.map((entry) => entry.clone())
      } else {
        object.material = material.clone()
      }
      if (catalogById[object.name]) {
        object.userData.catalogId = object.name
        object.userData.rest = object.position.clone()
      }
    })
    return next
  }, [scene])
  const [hoverId, setHoverId] = useState<string | null>(null)
  const [label, setLabel] = useState<LabelAnchor | null>(null)

  useLayoutEffect(() => {
    const nextLabels: LabelAnchor[] = []
    const activeColor = new Color(highlightColor)
    cloned.traverse((object) => {
      if (!isMesh(object)) return
      const id = object.userData.catalogId as string | undefined
      if (!id) return
      const entry = catalogById[id]
      const rest = object.userData.rest as Vector3
      if (!entry || !rest) return
      object.position.set(
        rest.x + entry.explode[0] * explode,
        rest.y + entry.explode[1] * explode,
        rest.z + entry.explode[2] * explode,
      )
      const material = object.material
      if (material instanceof MeshStandardMaterial) {
        const active = id === highlightId
        const hovered = id === hoverId && !active
        material.emissive.copy(active ? activeColor : new Color('#b7fff0'))
        material.emissiveIntensity = active ? 0.7 : hovered ? 0.22 : 0
      }
      const text = labelFor(id)
      if (text) {
        const world = object.position
        nextLabels.push({
          text,
          position: [world.x, world.y + 0.05, world.z],
        })
      }
    })
    const next = nextLabels[0] ?? null
    setLabel((current) => {
      if (!next) return current ? null : current
      if (
        current &&
        current.text === next.text &&
        Math.abs(current.position[0] - next.position[0]) < 0.001 &&
        Math.abs(current.position[1] - next.position[1]) < 0.001 &&
        Math.abs(current.position[2] - next.position[2]) < 0.001
      ) {
        return current
      }
      return next
    })
  }, [cloned, explode, highlightColor, highlightId, hoverId, labelFor])

  return (
    <>
      <primitive
        object={cloned}
        onClick={(event: ThreeEvent<MouseEvent>) => {
          event.stopPropagation()
          if (!interactive) return
          const id = event.object.userData.catalogId as string | undefined
          if (id) onSelect(id)
        }}
        onPointerMove={(event: ThreeEvent<PointerEvent>) => {
          event.stopPropagation()
          const id = event.object.userData.catalogId as string | undefined
          if (id) setHoverId(id)
        }}
        onPointerOut={() => setHoverId(null)}
      />
      {label ? (
        <Html position={label.position} center distanceFactor={2.4} zIndexRange={[20, 0]}>
          <div className="part-label">{label.text}</div>
        </Html>
      ) : null}
      <PinchSelect enabled={interactive} onSelect={onSelect} />
    </>
  )
}

function PinchSelect({ enabled, onSelect }: { enabled: boolean; onSelect: (id: string) => void }) {
  const { camera, scene, pointer, raycaster } = useThree()
  useEffect(() => {
    bridge.select = () => {
      if (!enabled) return
      raycaster.setFromCamera(pointer, camera)
      const hits = raycaster.intersectObjects(scene.children, true)
      const hit = hits.find((item) => item.object.userData.catalogId)
      const id = hit?.object.userData.catalogId as string | undefined
      if (id) onSelect(id)
    }
    return () => {
      bridge.select = null
    }
  }, [camera, enabled, onSelect, pointer, raycaster, scene])
  return null
}

useGLTF.preload('/models/schematic-anatomy.glb')
