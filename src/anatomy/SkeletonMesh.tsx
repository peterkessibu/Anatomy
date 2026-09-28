import { useEffect, useState } from 'react'
import type { Group } from 'three'
import { SKELETON_MODEL_URL, loadSkeleton } from './loader.ts'

type SkeletonMeshProps = {
  visible: boolean
  onReady: () => void
  onFailure: (message: string) => void
}

export function SkeletonMesh({ visible, onReady, onFailure }: SkeletonMeshProps) {
  const [skeleton, setSkeleton] = useState<Group | null>(null)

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

  if (!skeleton || !visible) return null
  return <primitive object={skeleton} />
}
