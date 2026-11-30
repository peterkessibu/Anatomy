import { Html, useGLTF } from '@react-three/drei'
import { useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Color, Mesh, MeshStandardMaterial, type Object3D, Vector2, Vector3 } from 'three'
import { matchesSex, type BodySex, type Structure, type SystemName } from '../catalog.ts'
import { keepInsideCrop } from '../anatomy/crop.ts'
import { skeletonPicking } from '../anatomy/picking.ts'
import { bridge } from '../lib/bridge.ts'
import { structureVisible, type Peel } from '../lib/layers.ts'
import type { PathologyView } from '../lib/compare.ts'
import { packs } from '../lib/packs.ts'

type AnatomyModelProps = {
  modelUrl: string
  byId: Record<string, Structure>
  explode: number
  peel: Peel
  highlightId: string | null
  relatedIds: string[]
  highlightColor: string
  relatedColor: string
  pathology: PathologyView | null
  interactive: boolean
  labelFor: (id: string) => string | null
  onSelect: (id: string) => void
  concealSystems?: readonly SystemName[]
  bodySex?: BodySex
  soloId?: string | null
}

type LabelAnchor = {
  text: string
  position: [number, number, number]
}

function isMesh(object: Object3D): object is Mesh {
  return (object as Mesh).isMesh === true
}

export function AnatomyModel({
  modelUrl,
  byId,
  explode,
  peel,
  highlightId,
  relatedIds,
  highlightColor,
  relatedColor,
  pathology,
  interactive,
  labelFor,
  onSelect,
  concealSystems = [],
  bodySex = 'male',
  soloId = null,
}: AnatomyModelProps) {
  const { scene } = useGLTF(modelUrl)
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
      object.userData.catalogId = object.name
      object.userData.rest = object.position.clone()
      object.userData.restScale = object.scale.clone()
      const first = object.material
      const standard = Array.isArray(first) ? first[0] : first
      if (standard instanceof MeshStandardMaterial) {
        object.userData.baseColor = standard.color.clone()
      }
    })
    return next
  }, [scene])
  const [hoverId, setHoverId] = useState<string | null>(null)
  const [label, setLabel] = useState<LabelAnchor | null>(null)
  useEffect(() => {
    bridge.hover?.(hoverId && byId[hoverId] ? hoverId : null)
  }, [byId, hoverId])

  useLayoutEffect(() => {
    const nextLabels: LabelAnchor[] = []
    const activeColor = new Color(highlightColor)
    const secondary = new Color(relatedColor)
    const related = new Set(relatedIds)
    cloned.traverse((object) => {
      if (!isMesh(object)) return
      const id = object.name
      const entry = byId[id]
      const rest = object.userData.rest as Vector3 | undefined
      const restScale = object.userData.restScale as Vector3 | undefined
      if (!entry || !rest || !restScale) {
        object.visible = true
        object.userData.selectable = false
        return
      }
      const visible = (soloId == null || id === soloId) && structureVisible(entry.system, peel) && matchesSex(entry.sex, bodySex)
      const diseased = Boolean(pathology && pathology.structureId === id && visible)
      // A loaded reference mesh owns this system. The schematic copy stays out of the way unless exploded or diseased.
      const yielded = concealSystems.includes(entry.system) && visible && !diseased
      object.visible = visible && !yielded
      object.userData.selectable = visible && !yielded
      object.position.set(
        rest.x + entry.explode[0] * explode + (diseased ? pathology!.offset[0] : 0),
        rest.y + entry.explode[1] * explode + (diseased ? pathology!.offset[1] : 0),
        rest.z + entry.explode[2] * explode + (diseased ? pathology!.offset[2] : 0),
      )
      object.scale.copy(restScale)
      if (diseased && pathology) object.scale.multiplyScalar(pathology.scale)
      const material = object.material
      if (material instanceof MeshStandardMaterial) {
        const base = object.userData.baseColor as Color | undefined
        if (base) material.color.copy(base)
        if (diseased && pathology) material.color.set(pathology.tint)
        const active = id === highlightId
        const linked = related.has(id) && !active
        const hovered = id === hoverId && !active && !linked
        if (!visible) {
          material.emissiveIntensity = 0
        } else if (active) {
          material.emissive.copy(activeColor)
          material.emissiveIntensity = 0.7
        } else if (linked) {
          material.emissive.copy(secondary)
          material.emissiveIntensity = 0.38
        } else if (diseased) {
          material.emissive.set(pathology!.tint)
          material.emissiveIntensity = 0.28
        } else {
          material.emissive.set('#b7fff0')
          material.emissiveIntensity = hovered ? 0.22 : 0
        }
      }
      if (!object.visible) return
      const text = labelFor(id)
      if (text) {
        const anchor: LabelAnchor = {
          text,
          position: [object.position.x, object.position.y + 0.05, object.position.z],
        }
        if (id === highlightId) nextLabels.unshift(anchor)
        else nextLabels.push(anchor)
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
  }, [bodySex, byId, cloned, concealSystems, explode, highlightColor, highlightId, hoverId, labelFor, pathology, peel, relatedColor, relatedIds, soloId])

  return (
    <>
      <primitive
        object={cloned}
        onClick={(event: ThreeEvent<MouseEvent>) => {
          event.stopPropagation()
          if (!interactive) return
          const id = event.object.userData.catalogId as string | undefined
          if (id && byId[id]) onSelect(id)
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
      <AimPointer enabled={interactive} byId={byId} />
    </>
  )
}

function AimPointer({ enabled, byId }: { enabled: boolean; byId: Record<string, Structure> }) {
  const { camera, scene, raycaster } = useThree()
  const point = useRef(new Vector2())
  useEffect(() => {
    bridge.aim = (x, y) => {
      if (!enabled) return null
      point.current.set(x, y)
      raycaster.setFromCamera(point.current, camera)
      const hits = keepInsideCrop(raycaster.intersectObjects(scene.children, true))
      for (const hit of hits) {
        if (!hit.object.visible) continue
        const id = hit.object.userData.catalogId
        if (typeof id === 'string' && byId[id]) return id
      }
      return null
    }
    return () => {
      bridge.aim = null
    }
  }, [byId, camera, enabled, raycaster, scene])
  return null
}

function PinchSelect({ enabled, onSelect }: { enabled: boolean; onSelect: (id: string) => void }) {
  const { camera, scene, pointer, raycaster } = useThree()
  useEffect(() => {
    bridge.select = () => {
      if (!enabled) return
      raycaster.setFromCamera(pointer, camera)
      const hits = keepInsideCrop(raycaster.intersectObjects(scene.children, true))
      const hit = hits.find((item) => item.object.userData.selectable && item.object.visible)
      if (!hit) return
      const partId = hit.object.userData.partId as string | undefined
      if (partId) {
        skeletonPicking.pick?.(partId)
        return
      }
      const id = hit.object.userData.catalogId as string | undefined
      if (id) onSelect(id)
    }
    return () => {
      bridge.select = null
    }
  }, [camera, enabled, onSelect, pointer, raycaster, scene])
  return null
}

for (const pack of packs) useGLTF.preload(pack.modelUrl)
