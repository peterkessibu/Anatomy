export type PackId = 'full' | 'upper-limb' | 'heart' | 'skull' | 'neuro'

export type CameraFrame = {
  position: [number, number, number]
  target: [number, number, number]
}

export type Pack = {
  id: PackId
  name: string
  blurb: string
  model: string
  ids: string[] | null
  frame: CameraFrame
}

const upperLimb = [
  'clavicle_left',
  'clavicle_right',
  'humerus_left',
  'humerus_right',
  'radius_left',
  'radius_right',
  'ulna_left',
  'ulna_right',
  'deltoid_left',
  'deltoid_right',
  'biceps_left',
  'biceps_right',
  'skin_arm_left',
  'skin_arm_right',
  'fascia_arm_left',
  'fascia_arm_right',
]

export const packs: Pack[] = [
  {
    id: 'full',
    name: 'Full body',
    blurb: 'The whole schematic mannequin.',
    model: '/models/schematic-anatomy.glb',
    ids: null,
    frame: { position: [0.62, 1.42, 2.7], target: [0, 1.15, 0] },
  },
  {
    id: 'upper-limb',
    name: 'Upper limb',
    blurb: 'Shoulder girdle, arm, and forearm. Uses a separate GLB.',
    model: '/models/upper-limb.glb',
    ids: upperLimb,
    frame: { position: [0.15, 1.2, 1.55], target: [0, 1.15, 0.04] },
  },
  {
    id: 'heart',
    name: 'Heart & vessels',
    blurb: 'Heart, lungs, and the thoracic cage around them.',
    model: '/models/schematic-anatomy.glb',
    ids: ['heart', 'lung_left', 'lung_right', 'sternum', 'ribcage', 'pectoralis_major', 'skin_torso', 'fascia_torso'],
    frame: { position: [0.28, 1.32, 1.15], target: [0.02, 1.24, 0.04] },
  },
  {
    id: 'skull',
    name: 'Skull',
    blurb: 'Cranium, mandible, and the brain inside.',
    model: '/models/schematic-anatomy.glb',
    ids: ['skull', 'mandible', 'brain', 'cervical_spine', 'skin_head', 'fascia_head'],
    frame: { position: [0.28, 1.68, 0.72], target: [0, 1.6, 0] },
  },
  {
    id: 'neuro',
    name: 'Neuro',
    blurb: 'Brain, skull, and the cervical cord region.',
    model: '/models/schematic-anatomy.glb',
    ids: ['brain', 'skull', 'cervical_spine', 'mandible', 'skin_head', 'fascia_head'],
    frame: { position: [0.35, 1.62, 0.95], target: [0, 1.55, -0.01] },
  },
]

export const packById: Record<PackId, Pack> = Object.fromEntries(packs.map((pack) => [pack.id, pack])) as Record<
  PackId,
  Pack
>

const PACK_KEY = 'anatomy-lab.pack.v1'

export function loadPackId(): PackId {
  try {
    const stored = localStorage.getItem(PACK_KEY)
    if (stored && stored in packById) return stored as PackId
  } catch {
    // Ignore private-mode storage failures.
  }
  return 'full'
}

export function savePackId(id: PackId) {
  localStorage.setItem(PACK_KEY, id)
}
