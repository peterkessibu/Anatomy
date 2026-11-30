import { Grid, OrbitControls } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { HdRegion } from '../anatomy/HdRegion.tsx'
import type { HdSpec } from '../anatomy/hdManifest.ts'
import { SkeletonMesh } from '../anatomy/SkeletonMesh.tsx'
import { StudioLight } from '../anatomy/StudioLight.tsx'
import type { BodySex, Structure, SystemName } from '../catalog.ts'
import type { PathologyView } from '../lib/compare.ts'
import { structureVisible, type Peel } from '../lib/layers.ts'
import type { CameraFrame } from '../lib/packs.ts'
import { AnatomyModel } from './AnatomyModel.tsx'
import { CameraRig } from './CameraRig.tsx'
import { ZoomBar, type ZoomLink } from './ZoomBar.tsx'
import { SCENE_COLORS, type Theme } from '../lib/theme.ts'
import { RegionCrop, type CropBox } from '../anatomy/crop.ts'

// How much closer than a pack's own minDistance the camera may come.
const CLOSE_ZOOM = 0.25

type ViewportProps = {
  modelUrl: string
  byId: Record<string, Structure>
  frame: CameraFrame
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
  resetToken: number
  showSkeleton?: boolean
  hdModels?: HdSpec[]
  crisp?: boolean
  bodySex?: BodySex
  soloId?: string | null
  theme?: Theme
  /** Body section to cut the scene to, or null for the whole model. */
  crop?: CropBox | null
}

export function Viewport({
  modelUrl,
  byId,
  frame,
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
  resetToken,
  showSkeleton = false,
  hdModels = [],
  crisp = true,
  bodySex = 'male',
  soloId = null,
  theme = 'dark',
  crop = null,
}: ViewportProps) {
  const colors = SCENE_COLORS[theme]
  const controlsRef = useRef<OrbitControlsImpl>(null)
  const zoomLink = useRef<ZoomLink>({ report: null, set: null })
  const rigFrame = useMemo(() => ({ ...frame, minDistance: frame.minDistance * CLOSE_ZOOM }), [frame])
  const homeDistance = useMemo(
    () => Math.hypot(frame.position[0] - frame.target[0], frame.position[1] - frame.target[1], frame.position[2] - frame.target[2]),
    [frame],
  )
  const [skeletonReady, setSkeletonReady] = useState(false)
  const [skeletonNotice, setSkeletonNotice] = useState<string | null>(null)
  const [hdSystemsByKey, setHdSystemsByKey] = useState<Record<string, SystemName[]>>({})
  const [hdNotice, setHdNotice] = useState<string | null>(null)
  const onSkeletonReady = useCallback(() => setSkeletonReady(true), [])
  const onSkeletonFailure = useCallback((message: string) => setSkeletonNotice(message), [])
  const onHdReady = useCallback((key: string, systems: SystemName[]) => {
    setHdSystemsByKey((current) => ({ ...current, [key]: systems }))
  }, [])
  const onHdFailure = useCallback((message: string) => setHdNotice(message), [])
  const bonesShowing = showSkeleton && structureVisible('bone', peel)
  const skeletonVisible = bonesShowing && skeletonReady
  const hdSystems = useMemo(() => {
    const systems = new Set<SystemName>()
    for (const list of Object.values(hdSystemsByKey)) {
      for (const system of list) systems.add(system)
    }
    return [...systems]
  }, [hdSystemsByKey])
  const concealSystems = useMemo(() => {
    const systems = new Set<SystemName>(hdSystems)
    if (skeletonVisible) systems.add('bone')
    return [...systems]
  }, [hdSystems, skeletonVisible])
  const hdKey = hdModels.map((spec) => `${spec.url}:${(spec.groups ?? []).join('|')}`).join(';')

  useEffect(() => {
    setHdSystemsByKey({})
    setHdNotice(null)
  }, [hdKey])

  return (
    <>
    <Canvas
      camera={{ position: frame.position, fov: 36, near: 0.01, far: 40 }}
      dpr={crisp ? [1, 2] : 1}
      gl={{ antialias: true, alpha: true }}
      onCreated={({ gl }) => {
        // Transparent, so the stage's CSS grid shows behind the model.
        gl.setClearColor(colors.background, 0)
      }}
    >
      <fog attach="fog" args={[colors.background, 7.5, 14]} />
      <RegionCrop box={crop} />
      <StudioLight />
      <hemisphereLight args={['#d5e6f2', colors.ground, 0.72]} />
      <directionalLight position={[3.2, 5.2, 2.4]} intensity={2.1} color="#f7f4ee" />
      <directionalLight position={[-2.4, 3.2, -4.8]} intensity={1.15} color="#d7e6f4" />
      <pointLight position={[0, 1.3, 1.6]} intensity={0.45} color="#ffd2bf" distance={6} />
      <SkeletonMesh
        visible={skeletonVisible}
        interactive={interactive}
        highlightId={highlightId}
        relatedIds={relatedIds}
        highlightColor={highlightColor}
        relatedColor={relatedColor}
        labelFor={labelFor}
        onSelect={onSelect}
        onReady={onSkeletonReady}
        onFailure={onSkeletonFailure}
        explode={explode}
        soloId={soloId}
      />
      <AnatomyModel
        modelUrl={modelUrl}
        byId={byId}
        explode={explode}
        peel={peel}
        highlightId={highlightId}
        relatedIds={relatedIds}
        highlightColor={highlightColor}
        relatedColor={relatedColor}
        pathology={pathology}
        interactive={interactive}
        labelFor={labelFor}
        onSelect={onSelect}
        concealSystems={concealSystems}
        bodySex={bodySex}
        soloId={soloId}
      />
      {hdModels.map((spec) => {
        const key = `${spec.url}:${(spec.groups ?? []).join('|')}`
        return (
          <HdRegion
            key={key}
            spec={spec}
            peel={peel}
            explode={explode}
            crisp={crisp}
            interactive={interactive}
            highlightId={highlightId}
            relatedIds={relatedIds}
            highlightColor={highlightColor}
            relatedColor={relatedColor}
            onSelect={onSelect}
            onReady={(systems) => onHdReady(key, systems)}
            onFailure={onHdFailure}
            bodySex={bodySex}
            soloId={soloId}
          />
        )
      })}
      <Grid
        position={[0, 0, 0]}
        args={[8, 8]}
        cellSize={0.2}
        cellThickness={0.6}
        cellColor={colors.cell}
        sectionSize={1}
        sectionThickness={1}
        sectionColor={colors.section}
        fadeDistance={5.5}
        fadeStrength={1.4}
        infiniteGrid
      />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]} receiveShadow>
        <circleGeometry args={[0.52, 48]} />
        <meshStandardMaterial color={colors.floor} roughness={0.9} metalness={0.05} />
      </mesh>
      <OrbitControls
        ref={controlsRef}
        makeDefault
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        minDistance={rigFrame.minDistance}
        maxDistance={rigFrame.maxDistance}
        minPolarAngle={0.35}
        maxPolarAngle={Math.PI - 0.35}
        target={frame.target}
      />
      <CameraRig controlsRef={controlsRef} resetToken={resetToken} frame={rigFrame} zoomLink={zoomLink} />
    </Canvas>
    {interactive ? (
      <ZoomBar
        link={zoomLink}
        homeDistance={homeDistance}
        minDistance={rigFrame.minDistance}
        maxDistance={rigFrame.maxDistance}
      />
    ) : null}
    {skeletonNotice || hdNotice ? (
      <p className="skeleton-toast" role="status">
        {skeletonNotice ?? hdNotice}
        <button
          type="button"
          onClick={() => {
            setSkeletonNotice(null)
            setHdNotice(null)
          }}
        >
          Dismiss
        </button>
      </p>
    ) : null}
    </>
  )
}
