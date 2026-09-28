import { Grid, OrbitControls } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { useCallback, useRef, useState } from 'react'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { SkeletonMesh } from '../anatomy/SkeletonMesh.tsx'
import { StudioLight } from '../anatomy/StudioLight.tsx'
import type { Structure } from '../catalog.ts'
import type { PathologyView } from '../lib/compare.ts'
import { structureVisible, type Peel } from '../lib/layers.ts'
import type { CameraFrame } from '../lib/packs.ts'
import { AnatomyModel } from './AnatomyModel.tsx'
import { CameraRig } from './CameraRig.tsx'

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
}: ViewportProps) {
  const controlsRef = useRef<OrbitControlsImpl>(null)
  const [skeletonReady, setSkeletonReady] = useState(false)
  const [skeletonNotice, setSkeletonNotice] = useState<string | null>(null)
  const onSkeletonReady = useCallback(() => setSkeletonReady(true), [])
  const onSkeletonFailure = useCallback((message: string) => setSkeletonNotice(message), [])
  const bonesShowing = showSkeleton && structureVisible('bone', peel)
  const skeletonVisible = bonesShowing && skeletonReady

  return (
    <>
    <Canvas
      camera={{ position: frame.position, fov: 36, near: 0.05, far: 40 }}
      dpr={[1, 2]}
      gl={{ antialias: true, alpha: false }}
      onCreated={({ gl }) => {
        gl.setClearColor('#10161d')
        gl.setPixelRatio(Math.min(window.devicePixelRatio, 2))
      }}
    >
      <color attach="background" args={['#10161d']} />
      <fog attach="fog" args={['#10161d', 7.5, 14]} />
      <StudioLight />
      <hemisphereLight args={['#d5e6f2', '#241910', 0.72]} />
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
        concealSchematicBones={skeletonVisible}
      />
      <Grid
        position={[0, 0, 0]}
        args={[8, 8]}
        cellSize={0.2}
        cellThickness={0.6}
        cellColor="#243140"
        sectionSize={1}
        sectionThickness={1}
        sectionColor="#314556"
        fadeDistance={5.5}
        fadeStrength={1.4}
        infiniteGrid
      />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]} receiveShadow>
        <circleGeometry args={[0.52, 48]} />
        <meshStandardMaterial color="#1a242e" roughness={0.9} metalness={0.05} />
      </mesh>
      <OrbitControls
        ref={controlsRef}
        makeDefault
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        minDistance={frame.minDistance}
        maxDistance={frame.maxDistance}
        minPolarAngle={0.35}
        maxPolarAngle={Math.PI - 0.35}
        target={frame.target}
      />
      <CameraRig controlsRef={controlsRef} resetToken={resetToken} frame={frame} />
    </Canvas>
    {skeletonNotice ? (
      <p className="skeleton-toast" role="status">
        {skeletonNotice}
        <button type="button" onClick={() => setSkeletonNotice(null)}>
          Dismiss
        </button>
      </p>
    ) : null}
    </>
  )
}
