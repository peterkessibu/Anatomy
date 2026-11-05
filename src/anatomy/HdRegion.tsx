import { Html } from '@react-three/drei'
import { useThree, type ThreeEvent } from '@react-three/fiber'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Box3, Color, MeshStandardMaterial, type Group, type Object3D, Vector3 } from 'three'
import type { BodySex, SystemName } from '../catalog.ts'
import { structureVisible, type Peel } from '../lib/layers.ts'
import { bridge } from '../lib/bridge.ts'
import { applyExplode } from './explode.ts'
import type { HdPart } from './hdLoader.ts'
import { loadHdModel } from './hdLoader.ts'
import type { HdSpec } from './hdManifest.ts'
import { skeletonPicking } from './picking.ts'

type HdRegionProps = {
  spec: HdSpec
  peel: Peel
  explode: number
  crisp: boolean
  interactive: boolean
  highlightId: string | null
  relatedIds: string[]
  highlightColor: string
  relatedColor: string
  onSelect: (id: string) => void
  onReady: (systems: SystemName[]) => void
  onFailure: (message: string) => void
  bodySex: BodySex
  soloId?: string | null
}

const bounds = new Box3()
const boundsCenter = new Vector3()

function anchorOf(mesh: Object3D): [number, number, number] {
  bounds.setFromObject(mesh)
  bounds.getCenter(boundsCenter)
  return [boundsCenter.x, boundsCenter.y + 0.03, boundsCenter.z]
}

export function HdRegion({
  spec,
  peel,
  explode,
  crisp,
  interactive,
  highlightId,
  relatedIds,
  highlightColor,
  relatedColor,
  onSelect,
  onReady,
  onFailure,
  bodySex,
  soloId = null,
}: HdRegionProps) {
  const [model, setModel] = useState<Group | null>(null)
  const [hoverId, setHoverId] = useState<string | null>(null)
  const [focusId, setFocusId] = useState<string | null>(null)
  const gl = useThree((state) => state.gl)
  const onReadyRef = useRef(onReady)
  onReadyRef.current = onReady
  const parts = (model?.userData.parts as HdPart[] | undefined) ?? []
  const byId = useMemo(() => Object.fromEntries(parts.map((part) => [part.id, part])), [parts])

  useEffect(() => {
    let cancelled = false
    setModel(null)
    loadHdModel(spec)
      .then((group) => {
        if (cancelled) return
        setModel(group)
        onReadyRef.current((group.userData.systems as SystemName[] | undefined) ?? [])
      })
      .catch((error: unknown) => {
        console.error(`Failed to load ${spec.url}`, error)
        if (!cancelled) onFailure(`Could not load ${spec.url}. The schematic model is still available.`)
      })
    return () => {
      cancelled = true
    }
  }, [onFailure, spec])

  const selectPart = useCallback(
    (partId: string) => {
      const part = byId[partId]
      if (!part) return
      setFocusId(part.id)
      if (part.catalogId) onSelect(part.catalogId)
    },
    [byId, onSelect],
  )

  useEffect(() => {
    if (!interactive) return
    skeletonPicking.pick = selectPart
    return () => {
      if (skeletonPicking.pick === selectPart) skeletonPicking.pick = null
    }
  }, [interactive, selectPart])

  useLayoutEffect(() => {
    if (!model) return
    model.visible = true
    applyExplode(model, explode)
    const anisotropy = crisp ? Math.min(8, gl.capabilities.getMaxAnisotropy()) : 1
    const active = new Color(highlightColor)
    const secondary = new Color(relatedColor)
    const hover = new Color('#b7fff0')
    const related = new Set(relatedIds)
    for (const part of parts) {
      const show =
        (soloId == null || part.catalogId === soloId) &&
        structureVisible(part.system, peel) &&
        (!part.sex || part.sex === bodySex)
      part.mesh.visible = show
      const material = part.mesh.material
      const standard = material instanceof MeshStandardMaterial ? material : null
      if (!standard) continue
      const map = standard.map
      if (map && map.anisotropy !== anisotropy) {
        map.anisotropy = anisotropy
        map.needsUpdate = true
      }
      const focused = part.id === focusId
      const hovered = part.id === hoverId && !focused
      const grouped = part.catalogId != null && part.catalogId === highlightId
      const linked = !grouped && part.catalogId != null && related.has(part.catalogId)
      if (focused || grouped) {
        standard.emissive.copy(active)
        standard.emissiveIntensity = focused ? 0.72 : 0.5
      } else if (hovered) {
        standard.emissive.copy(hover)
        standard.emissiveIntensity = 0.34
      } else if (linked) {
        standard.emissive.copy(secondary)
        standard.emissiveIntensity = 0.32
      } else {
        standard.emissive.set('#000000')
        standard.emissiveIntensity = 0
      }
    }
  }, [bodySex, crisp, explode, focusId, gl, highlightColor, highlightId, hoverId, model, parts, peel, relatedColor, relatedIds, soloId])

  useEffect(() => {
    bridge.hover?.((hoverId && byId[hoverId]?.catalogId) || null)
  }, [byId, hoverId])

  const label = useMemo(() => {
    const part = (hoverId && byId[hoverId]) || (focusId && byId[focusId]) || null
    if (!part?.mesh.visible) return null
    const text = part.fma ? `${part.name} · ${part.fma}` : part.name
    return { text, position: anchorOf(part.mesh) }
  }, [byId, focusId, hoverId])

  const onPointerMove = useCallback((event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation()
    const id = event.object.userData.partId as string | undefined
    if (!id) return
    setHoverId((current) => (current === id ? current : id))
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

  if (!model) return null

  return (
    <>
      <primitive object={model} onPointerMove={onPointerMove} onPointerOut={() => setHoverId(null)} onClick={onClick} />
      {label ? (
        <Html position={label.position} center distanceFactor={2.2} zIndexRange={[24, 0]}>
          <div className="part-label">{label.text}</div>
        </Html>
      ) : null}
    </>
  )
}
