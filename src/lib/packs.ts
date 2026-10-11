import type { Structure } from '../catalog.ts'
import { catalog } from '../catalog.ts'
import heart from '../data/heart-vessels.json'
import neuro from '../data/neuro.json'
import skull from '../data/skull-pack.json'
import lowerLimb from '../data/lower-limb.json'
import upperLimb from '../data/upper-limb.json'

export type PackId = 'full' | 'upper-limb' | 'lower-limb' | 'heart' | 'skull' | 'neuro'

export type CameraFrame = {
  position: [number, number, number]
  target: [number, number, number]
  minDistance: number
  maxDistance: number
}

export type Pack = {
  id: PackId
  label: string
  blurb: string
  modelUrl: string
  camera: CameraFrame
  structures: Structure[]
  byId: Record<string, Structure>
}

function asStructures(value: unknown): Structure[] {
  return value as Structure[]
}

function makePack(
  id: PackId,
  label: string,
  blurb: string,
  modelUrl: string,
  camera: CameraFrame,
  structures: Structure[],
): Pack {
  return {
    id,
    label,
    blurb,
    modelUrl,
    camera,
    structures,
    byId: Object.fromEntries(structures.map((structure) => [structure.id, structure])),
  }
}

export const packs: Pack[] = [
  makePack(
    'full',
    'Full body',
    'Skeleton, muscles, and organs',
    '/models/schematic-anatomy.glb',
    { position: [0.85, 1.15, 3.45], target: [0, 0.9, 0], minDistance: 1.4, maxDistance: 8 },
    catalog,
  ),
  makePack(
    'upper-limb',
    'Upper limb',
    'Shoulder to wrist',
    '/models/schematic-upper-limb.glb',
    { position: [0.2, 1.05, 2.25], target: [0, 0.98, 0], minDistance: 0.75, maxDistance: 5 },
    asStructures(upperLimb),
  ),
  makePack(
    'lower-limb',
    'Lower limb',
    'Hip to ankle',
    '/models/schematic-lower-limb.glb',
    { position: [0.4, 0.85, 2.2], target: [0, 0.78, 0], minDistance: 0.7, maxDistance: 5 },
    asStructures(lowerLimb),
  ),
  makePack(
    'heart',
    'Heart & vessels',
    'Chambers, valves, and great vessels',
    '/models/schematic-heart.glb',
    { position: [0.72, 0.86, 1.55], target: [0, 0.72, 0], minDistance: 0.4, maxDistance: 4 },
    asStructures(heart),
  ),
  makePack(
    'skull',
    'Skull',
    'Vault and facial bones',
    '/models/schematic-skull.glb',
    { position: [0.55, 0.92, 1.65], target: [0, 0.82, 0], minDistance: 0.45, maxDistance: 4 },
    asStructures(skull),
  ),
  makePack(
    'neuro',
    'Neuro',
    'Cerebrum, cerebellum, brainstem, and ventricles',
    '/models/schematic-neuro.glb',
    { position: [0.62, 0.95, 1.75], target: [0, 0.82, 0], minDistance: 0.45, maxDistance: 4 },
    asStructures(neuro),
  ),
]

export const packById: Record<PackId, Pack> = {
  full: packs[0]!,
  'upper-limb': packs[1]!,
  'lower-limb': packs[2]!,
  heart: packs[3]!,
  skull: packs[4]!,
  neuro: packs[5]!,
}

export function isPackId(value: string): value is PackId {
  return Object.prototype.hasOwnProperty.call(packById, value)
}

export function defaultStructureId(pack: Pack): string {
  const preferred = pack.structures.find((structure) => structure.system !== 'skin' && structure.system !== 'fascia')
  return (preferred ?? pack.structures[0])!.id
}
