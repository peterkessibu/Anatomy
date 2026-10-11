import type { PackId } from '../lib/packs.ts'

export type HdRegionId = 'upper-limb' | 'skull' | 'heart' | 'neuro'

export type HdSpec = {
  id: HdRegionId
  url: string
  height: number
  centerY: number
  /** Radians, applied before the model is fitted to the camera. */
  rotation?: [number, number, number]
}

/** Crisp uses the full Draco mesh. Fast uses the simplified LOD. */
export function hdForPack(packId: PackId, crisp: boolean): HdSpec | null {
  if (packId === 'upper-limb') {
    return {
      id: 'upper-limb',
      url: crisp ? '/models/hd/upper-limb.glb' : '/models/hd/upper-limb.lod.glb',
      height: 1.5,
      centerY: 0.98,
    }
  }
  if (packId === 'heart') {
    return {
      id: 'heart',
      url: '/models/hd/heart.glb',
      height: 0.85,
      centerY: 0.72,
    }
  }
  if (packId === 'neuro') {
    return {
      id: 'neuro',
      url: '/models/hd/brain.glb',
      height: 0.7,
      centerY: 0.82,
    }
  }
  if (packId === 'skull') {
    return {
      id: 'skull',
      url: crisp ? '/models/hd/skull.glb' : '/models/hd/skull.lod.glb',
      height: 0.48,
      centerY: 0.82,
    }
  }
  return null
}
