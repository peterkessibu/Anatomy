import type { CropBox } from '../anatomy/crop.ts'
import type { Structure } from '../catalog.ts'
import { catalog } from '../catalog.ts'
import heart from '../data/heart-vessels.json'
import neuro from '../data/neuro.json'
import skull from '../data/skull-pack.json'
import lowerLimb from '../data/lower-limb.json'
import upperLimb from '../data/upper-limb.json'

export type PackId = 'full' | 'thorax' | 'abdomen' | 'pelvis' | 'upper-limb' | 'lower-limb' | 'heart' | 'skull' | 'neuro'

/** Packs drawn from the full-body model: the same skeleton, reference meshes, and notes. */
const BODY_PACKS: ReadonlySet<PackId> = new Set<PackId>(['full', 'thorax', 'abdomen', 'pelvis'])

export function isBodyPack(id: PackId): boolean {
  return BODY_PACKS.has(id)
}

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
  /** Body sections only: the part of the full-body model that stays in view. */
  crop: CropBox | null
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
  crop: CropBox | null = null,
): Pack {
  return {
    id,
    label,
    blurb,
    modelUrl,
    camera,
    structures,
    byId: Object.fromEntries(structures.map((structure) => [structure.id, structure])),
    crop,
  }
}

/** Full-body structures in these catalog regions, plus a few neighbours the section also shows. */
function section(regions: string[], extra: string[] = []): Structure[] {
  return catalog.filter((structure) => regions.includes(structure.region) || extra.includes(structure.id))
}

// A part is shown whole when its centre is inside the box. Boxes are measured from the
// full-body model's mesh bounds; x stops short of the arms (humerus centre at |x| 0.255).
const THORAX_CROP: CropBox = { min: [-0.195, 1.14, -0.17], max: [0.195, 1.52, 0.2] }
const ABDOMEN_CROP: CropBox = { min: [-0.19, 0.84, -0.17], max: [0.19, 1.18, 0.2] }
const PELVIS_CROP: CropBox = { min: [-0.19, 0.72, -0.16], max: [0.19, 1.07, 0.17] }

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
    'thorax',
    'Thorax',
    'Heart, lungs, and ribcage',
    '/models/schematic-anatomy.glb',
    { position: [0.42, 1.4, 1.3], target: [0, 1.32, 0.02], minDistance: 0.35, maxDistance: 3 },
    section(['Thorax', 'Trunk'], ['spinal_cord', 'clavicle_left', 'clavicle_right']),
    THORAX_CROP,
  ),
  makePack(
    'abdomen',
    'Abdomen',
    'Liver, stomach, kidneys, and bowel',
    '/models/schematic-anatomy.glb',
    { position: [0.42, 1.08, 1.25], target: [0, 1.01, 0.02], minDistance: 0.35, maxDistance: 3 },
    section(['Abdomen', 'Trunk'], ['spinal_cord', 'ribcage']),
    ABDOMEN_CROP,
  ),
  makePack(
    'pelvis',
    'Pelvis',
    'Pelvic bones and organs',
    '/models/schematic-anatomy.glb',
    { position: [0.42, 0.96, 1.2], target: [0, 0.9, 0.0], minDistance: 0.35, maxDistance: 3 },
    section(['Pelvis', 'Trunk']),
    PELVIS_CROP,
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

export const packById = Object.fromEntries(packs.map((pack) => [pack.id, pack])) as Record<PackId, Pack>

export function isPackId(value: string): value is PackId {
  return Object.prototype.hasOwnProperty.call(packById, value)
}

export function defaultStructureId(pack: Pack): string {
  const preferred = pack.structures.find((structure) => structure.system !== 'skin' && structure.system !== 'fascia')
  return (preferred ?? pack.structures[0])!.id
}
