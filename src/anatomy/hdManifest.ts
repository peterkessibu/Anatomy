import { isBodyPack, type PackId } from '../lib/packs.ts'

export type HdRegionId = 'upper-limb' | 'lower-limb' | 'skull' | 'heart' | 'neuro' | 'torso' | 'full'

/** Same placement the full-body skeleton uses after its right side is mirrored. */
export const SKELETON_FIT = {
  scale: 1.0613386211029108,
  position: [0, -0.009701957272904927, -0.010574715887001516] as [number, number, number],
  explodeOrigin: [0, 0.9, 0] as [number, number, number],
}

/**
 * placeRegion of the mirrored coloured skull at height 0.48, centerY 0.82.
 * Head and neck meshes are in that skull's local frame, so they use this fit
 * instead of fitting their own bounding box.
 */
export const SKULL_FIT = {
  scale: 2.3843112435685097,
  position: [0, -3.0055193718945428, 0.003494917279591369] as [number, number, number],
}

/** placeRegion of heart.glb at height 0.85, centerY 0.72. The pericardium uses it. */
export const HEART_FIT = {
  scale: 0.006705579998435121,
  position: [-0.1436197877481989, 1.4792389269743058, -7.60405875519871] as [number, number, number],
}

/** placeRegion of brain.glb at height 0.7, centerY 0.82. The dura uses it. */
export const BRAIN_FIT = {
  scale: 0.0038887527419295908,
  position: [0.002824591186848944, 1.1298319065876075, -5.925297822062131] as [number, number, number],
}

export type HdSpec = {
  id: HdRegionId
  /** Catalog this mesh should select. Defaults to id. */
  catalog?: 'full' | 'upper-limb' | 'lower-limb' | 'skull' | 'heart' | 'neuro'
  url: string
  height: number
  centerY: number
  /** Radians, applied before the model is fitted to the camera. */
  rotation?: [number, number, number]
  /** 'skeleton' and 'skull' reuse a shared frame instead of fitting this file's own bbox. */
  fit?: 'self' | 'skeleton' | 'skull' | 'heart' | 'brain'
  /** When set, only meshes parented under these group names are kept. */
  groups?: readonly string[]
}

const TORSO_MUSCLE_GROUPS = ['Muscles of back', 'Muscles of thorax', 'Muscles of abdomen', 'Muscles of upper limb']
const ARM_MUSCLE_GROUPS = ['Arm - muscles', 'Forearm - muscles', 'Hand and wrist - muscles']
const LEG_MUSCLE_GROUPS = ['Muscles']

/** Crisp uses the full Draco mesh. Fast uses the simplified LOD where one exists. */
export function hdModelsForPack(packId: PackId, crisp: boolean): HdSpec[] {
  if (isBodyPack(packId)) {
    return [
      {
        id: 'torso',
        catalog: 'full',
        url: crisp ? '/models/hd/torso-muscles.glb' : '/models/hd/torso-muscles.lod.glb',
        height: 1.8,
        centerY: 0.9,
        fit: 'skeleton',
        groups: TORSO_MUSCLE_GROUPS,
      },
      {
        id: 'upper-limb',
        catalog: 'full',
        url: crisp ? '/models/hd/upper-limb.glb' : '/models/hd/upper-limb.lod.glb',
        height: 1.8,
        centerY: 0.9,
        fit: 'skeleton',
        groups: ARM_MUSCLE_GROUPS,
      },
      {
        id: 'lower-limb',
        catalog: 'full',
        url: crisp ? '/models/hd/lower-limb.glb' : '/models/hd/lower-limb.lod.glb',
        height: 1.8,
        centerY: 0.9,
        fit: 'skeleton',
        groups: LEG_MUSCLE_GROUPS,
      },
      {
        id: 'full',
        catalog: 'full',
        url: '/models/hd/torso-organs.glb',
        height: 1.8,
        centerY: 0.9,
        fit: 'skeleton',
      },
      {
        id: 'full',
        catalog: 'full',
        url: '/models/hd/spinal-cord.glb',
        height: 1.8,
        centerY: 0.9,
        fit: 'skeleton',
      },
      {
        id: 'full',
        catalog: 'full',
        url: '/models/hd/torso-membranes.glb',
        height: 1.8,
        centerY: 0.9,
        fit: 'skeleton',
      },
      {
        id: 'full',
        catalog: 'full',
        url: '/models/hd/female-pelvis.glb',
        height: 1.8,
        centerY: 0.9,
        fit: 'skeleton',
      },
      {
        id: 'full',
        catalog: 'full',
        url: '/models/hd/lymph.glb',
        height: 1.8,
        centerY: 0.9,
        fit: 'skeleton',
      },
      {
        id: 'full',
        catalog: 'full',
        url: '/models/hd/skin.glb',
        height: 1.8,
        centerY: 0.9,
        fit: 'skeleton',
      },
    ]
  }
  if (packId === 'heart') {
    const heart = hdForPack('heart', crisp)
    return heart
      ? [
          heart,
          {
            id: 'heart',
            url: '/models/hd/heart-membranes.glb',
            height: 0.85,
            centerY: 0.72,
            fit: 'heart',
          },
        ]
      : []
  }
  if (packId === 'neuro') {
    const neuro = hdForPack('neuro', crisp)
    return neuro
      ? [
          neuro,
          {
            id: 'neuro',
            url: '/models/hd/dura.glb',
            height: 0.7,
            centerY: 0.82,
            fit: 'brain',
          },
        ]
      : []
  }
  if (packId === 'skull') {
    const skull = hdForPack('skull', crisp)
    return skull
      ? [
          skull,
          {
            id: 'skull',
            url: '/models/hd/skull-soft.glb',
            height: 0.48,
            centerY: 0.82,
            fit: 'skull',
          },
        ]
      : []
  }
  const single = hdForPack(packId, crisp)
  return single ? [single] : []
}

export function hdForPack(packId: PackId, crisp: boolean): HdSpec | null {
  if (packId === 'upper-limb') {
    return {
      id: 'upper-limb',
      url: crisp ? '/models/hd/upper-limb.glb' : '/models/hd/upper-limb.lod.glb',
      height: 1.5,
      centerY: 0.98,
    }
  }
  if (packId === 'lower-limb') {
    return {
      id: 'lower-limb',
      url: crisp ? '/models/hd/lower-limb.glb' : '/models/hd/lower-limb.lod.glb',
      height: 1.45,
      centerY: 0.78,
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
