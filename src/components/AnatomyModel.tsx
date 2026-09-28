import { Html, useGLTF } from '@react-three/drei'
import { useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { Color, Mesh, MeshStandardMaterial, type Object3D, Vector3 } from 'three'
import { catalogById, layerVisible } from '../catalog.ts'
import { bridge } from '../lib/bridge.ts'

type AnatomyModelProps = {
  modelUrl: string
  allowIds: string[] | null
  explode: number
  highlightIds: string[]
  highlightColor: string
  layerDepth: number
  pathology: boolean
  interactive: boolean
  labelFor: (id: string) => string | null
  onSelect: (id: string) => void
}

type LabelAnchor = {
  id: string
  text: string
  position: [number, number, number]
}

function isMesh(object: Object3D): object is Mesh {
  return (object as Mesh).isMesh === true
}

function sameLabels(current: LabelAnchor[], next: LabelAnchor[]): boolean {
  if (current.length !== next.length) return false
  return current.every((label, index) => {
    const other = next[index]
    if (!other || label.id !== other.id || label.text !== other.text) return false
    return (
      Math.abs(label.position[0] - other.position[0]) < 0.001 &&
      Math.abs(label.position[1] - other.position[1]) < 0.001 &&
      Math.abs(label.position[2] - other.position[2]) < 0.001
    )
  })
}

export function AnatomyModel({
  modelUrl,
  allowIds,
  explode,
  highlightIds,
  highlightColor,
  layerDepth,
  pathology,
  interactive,
  labelFor,
  onSelect,
}: AnatomyModelProps) {
  const { scene } = useGLTF(modelUrl)
  const allow = useMemo(() => (allowIds ? new Set(allowIds) : null), [allowIds])
  const highlightSet = useMemo(() => new Set(highlightIds), [highlightIds])
  const cloned = useMemo(() => {
    const next = scene.clone(true)
    next.traverse((object) => {
      if (!isMesh(object)) return
      const material = object.material
      if (Array.isArray(material)) object.material = material.map((entry) => entry.clone())
      else object.material = material.clone()
      object.userData.rest = object.position.clone()
      object.userData.restScale = object.scale.clone()
      if (catalogById[object.name]) object.userData.catalogId = object.name
      const meshMaterial = object.material
      if (meshMaterial instanceof MeshStandardMaterial) {
        object.userData.baseColor = meshMaterial.color.clone()
      }
    })
    return next
  }, [scene])
  const [hoverId, setHoverId] = useState<string | null>(null)
  const [labels, setLabels] = useState<LabelAnchor[]>([])

  useLayoutEffect(() => {
    const nextLabels: LabelAnchor[] = []
    const activeColor = new Color(highlightColor)
    cloned.traverse((object) => {
      if (!isMesh(object)) return
      const id = object.userData.catalogId as string | undefined
      if (!id) return
      const entry = catalogById[id]
      const rest = object.userData.rest as Vector3
      const restScale = object.userData.restScale as Vector3
      if (!entry || !rest || !restScale) return
      const shown = layerVisible(entry.layer, layerDepth) && (!allow || allow.has(id))
      object.visible = shown
      object.position.set(
        rest.x + entry.explode[0] * explode,
        rest.y + entry.explode[1] * explode,
        rest.z + entry.explode[2] * explode,
      )
      object.scale.copy(restScale)
      if (pathology && highlightSet.has(id)) object.scale.multiplyScalar(1.14)
      const material = object.material
      if (material instanceof MeshStandardMaterial) {
        const base = object.userData.baseColor as Color | undefined
        if (pathology && highlightSet.has(id)) material.color.set('#7a3040')
        else if (base) material.color.copy(base)
        const active = highlightSet.has(id)
        const hovered = id === hoverId && !active
        material.emissive.copy(active ? activeColor : new Color('#b7fff0'))
        material.emissiveIntensity = active ? 0.7 : hovered ? 0.22 : 0
      }
      const text = shown ? labelFor(id) : null
      if (text) {
        nextLabels.push({
          id,
          text,
          position: [object.position.x, object.position.y + 0.05, object.position.z],
        })
      }
    })
    setLabels((current) => (sameLabels(current, nextLabels) ? current : nextLabels.slice(0, 4)))
  }, [allow, cloned, explode, highlightColor, highlightSet, hoverId, labelFor, layerDepth, pathology])

  return (
    <>
      <primitive
        object={cloned}
        onClick={(event: ThreeEvent<MouseEvent>) => {
          event.stopPropagation()
          if (!interactive) return
          const id = event.object.userData.catalogId as string | undefined
          if (id && event.object.visible) onSelect(id)
        }}
        onPointerMove={(event: ThreeEvent<PointerEvent>) => {
          event.stopPropagation()
          const id = event.object.userData.catalogId as string | undefined
          if (id && event.object.visible) setHoverId(id)
        }}
        onPointerOut={() => setHoverId(null)}
      />
      {labels.map((label) => (
        <Html key={label.id} position={label.position} center distanceFactor={2.4} zIndexRange={[20, 0]}>
          <div className="part-label">{label.text}</div>
        </Html>
      ))}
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
      const hit = hits.find((item) => item.object.visible && item.object.userData.catalogId)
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
useGLTF.preload('/models/upper-limb.glb')
