import { Html } from '@react-three/drei'
import { useThree, type ThreeEvent } from '@react-three/fiber'
import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { Box3, Color, MeshStandardMaterial, type Group, type Object3D, Vector3 } from 'three'
import { bridge } from '../lib/bridge.ts'
import { applyExplode } from './explode.ts'
import { SKELETON_MODEL_URL, loadSkeleton } from './loader.ts'
import { skeletonPicking } from './picking.ts'
import { readRegistry, type AnatomyPart, type AnatomyRegistry } from './registry.ts'

type SkeletonMeshProps = {
  visible: boolean
  interactive: boolean
  highlightId: string | null
  relatedIds: string[]
  highlightColor: string
  relatedColor: string
  labelFor: (id: string) => string | null
  onSelect: (id: string) => void
  onReady: () => void
  onFailure: (message: string) => void
  explode: number
  soloId?: string | null
}

const bounds = new Box3()
const boundsCenter = new Vector3()

function anchorOf(objects: Object3D[]): [number, number, number] {
  bounds.makeEmpty()
  for (const object of objects) bounds.expandByObject(object)
  bounds.getCenter(boundsCenter)
  return [boundsCenter.x, boundsCenter.y + 0.04, boundsCenter.z]
}

export function SkeletonMesh({
  visible,
  interactive,
  highlightId,
  relatedIds,
  highlightColor,
  relatedColor,
  labelFor,
  onSelect,
  onReady,
  onFailure,
  explode,
  soloId = null,
}: SkeletonMeshProps) {
  const [skeleton, setSkeleton] = useState<Group | null>(null)
  const [hoverId, setHoverId] = useState<string | null>(null)
  const [focus, setFocus] = useState<{ partId: string; catalogId: string | null } | null>(null)
  const gl = useThree((state) => state.gl)
  const registry = skeleton ? readRegistry(skeleton) : null

  useEffect(() => {
    let cancelled = false
    loadSkeleton()
      .then((group) => {
        if (cancelled) return
        setSkeleton(group)
        onReady()
      })
      .catch((error: unknown) => {
        console.error(`Failed to load skeleton model at ${SKELETON_MODEL_URL}`, error)
        if (!cancelled) {
          onFailure(`Could not load ${SKELETON_MODEL_URL}. The schematic models are still available.`)
        }
      })
    return () => {
      cancelled = true
    }
  }, [onFailure, onReady])

  const selectPart = useCallback(
    (partId: string) => {
      const part = registry?.byId[partId]
      if (!part?.mesh) return
      setFocus({ partId: part.id, catalogId: part.catalogId })
      if (part.catalogId) onSelect(part.catalogId)
    },
    [onSelect, registry],
  )

  useEffect(() => {
    if (!visible || !interactive) return
    skeletonPicking.pick = selectPart
    return () => {
      skeletonPicking.pick = null
    }
  }, [interactive, selectPart, visible])

  useEffect(() => {
    setFocus((current) => {
      if (!current) return null
      if (current.catalogId && current.catalogId === highlightId) return current
      return null
    })
  }, [highlightId])

  useEffect(() => {
    if (!visible) setHoverId(null)
  }, [visible])

  useEffect(() => {
    // readRegistry is rebuilt from the same skeleton each render, so the skeleton is the dependency.
    bridge.hover?.((hoverId && skeleton && readRegistry(skeleton)?.byId[hoverId]?.catalogId) || null)
  }, [hoverId, skeleton])

  useEffect(() => {
    gl.domElement.style.cursor = hoverId && visible ? 'pointer' : ''
    return () => {
      gl.domElement.style.cursor = ''
    }
  }, [gl, hoverId, visible])

  useLayoutEffect(() => {
    if (!skeleton) return
    applyExplode(skeleton, explode)
  }, [explode, skeleton])

  useLayoutEffect(() => {
    if (!registry) return
    for (const part of registry.parts) {
      if (!part.mesh) continue
      part.mesh.visible = soloId == null || part.catalogId === soloId
    }
  }, [registry, soloId])

  useLayoutEffect(() => {
    if (!registry) return
    const active = new Color(highlightColor)
    const secondary = new Color(relatedColor)
    const hover = new Color('#b7fff0')
    const related = new Set(relatedIds)
    const focusedId = focus?.partId ?? null
    const focused = focusedId ? registry.byId[focusedId] : undefined
    const direct = Boolean(focused && (focused.catalogId == null || focused.catalogId === highlightId))
    for (const part of registry.parts) {
      const material = part.mesh?.material
      if (!(material instanceof MeshStandardMaterial)) continue
      const isFocused = part.id === focusedId
      const isHover = part.id === hoverId && !isFocused
      const grouped = !direct && part.catalogId != null && part.catalogId === highlightId
      const linked = !direct && !grouped && part.catalogId != null && related.has(part.catalogId)
      if (isFocused) {
        material.emissive.copy(active)
        material.emissiveIntensity = 0.72
      } else if (isHover) {
        material.emissive.copy(hover)
        material.emissiveIntensity = 0.34
      } else if (grouped) {
        material.emissive.copy(active)
        material.emissiveIntensity = 0.55
      } else if (linked) {
        material.emissive.copy(secondary)
        material.emissiveIntensity = 0.32
      } else {
        material.emissive.set('#000000')
        material.emissiveIntensity = 0
      }
    }
  }, [focus, highlightColor, highlightId, hoverId, registry, relatedColor, relatedIds])

  const label = useMemo(() => {
    if (!registry) return null
    return labelAnchor(registry, { interactive, hoverId, focusedId: focus?.partId ?? null, highlightId, labelFor })
  }, [focus, highlightId, hoverId, interactive, labelFor, registry])

  const onPointerMove = useCallback((event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation()
    const id = event.object.userData.partId as string | undefined
    if (!id) return
    setHoverId((current) => (current === id ? current : id))
  }, [])

  const onPointerOut = useCallback((event: ThreeEvent<PointerEvent>) => {
    const next = event.intersections.find((hit) => typeof hit.object.userData.partId === 'string')
    setHoverId(next ? (next.object.userData.partId as string) : null)
  }, [])

  const onClick = useCallback(
    (event: ThreeEvent<MouseEvent>) => {
      event.stopPropagation()
      if (!interactive || event.delta > 4) return
      const id = event.object.userData.partId as string | undefined
      if (id) selectPart(id)
    },
    [interactive, selectPart],
  )

  if (!skeleton || !visible) return null

  return (
    <>
      <primitive object={skeleton} onPointerMove={onPointerMove} onPointerOut={onPointerOut} onClick={onClick} />
      {label ? (
        <Html position={label.position} center distanceFactor={2.4} zIndexRange={[24, 0]}>
          <div className="part-label">{label.text}</div>
        </Html>
      ) : null}
    </>
  )
}

function labelAnchor(
  registry: AnatomyRegistry,
  state: {
    interactive: boolean
    hoverId: string | null
    focusedId: string | null
    highlightId: string | null
    labelFor: (id: string) => string | null
  },
): { text: string; position: [number, number, number] } | null {
  const hovered = state.interactive && state.hoverId ? registry.byId[state.hoverId] : undefined
  if (hovered?.mesh) return { text: hovered.name, position: anchorOf([hovered.mesh]) }

  const focused = state.interactive && state.focusedId ? registry.byId[state.focusedId] : undefined
  if (focused?.mesh) return { text: focused.name, position: anchorOf([focused.mesh]) }

  if (!state.highlightId) return null
  const matches = (registry.byCatalogId[state.highlightId] ?? [])
    .map((id) => registry.byId[id])
    .filter((part): part is AnatomyPart => Boolean(part?.mesh))
  if (!matches.length) return null
  const position = anchorOf(matches.map((part) => part.mesh as Object3D))
  if (!state.interactive) {
    const text = state.labelFor(state.highlightId)
    return text ? { text, position } : null
  }
  if (matches.length === 1) return { text: matches[0].name, position: anchorOf([matches[0].mesh as Object3D]) }
  const text = state.labelFor(state.highlightId)
  return text ? { text, position } : null
}
