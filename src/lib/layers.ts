import type { SystemName } from '../catalog.ts'

export const peelOrder = ['all', 'skin', 'fascia', 'muscle', 'bone', 'lymph'] as const

export type Peel = (typeof peelOrder)[number]

export const peelLabel: Record<Peel, string> = {
  all: 'All',
  skin: 'Skin',
  fascia: 'Fascia',
  muscle: 'Muscle',
  bone: 'Bone',
  lymph: 'Lymph',
}

export function structureVisible(system: SystemName, peel: Peel): boolean {
  if (peel === 'all') return system !== 'skin' && system !== 'fascia'
  if (peel === 'lymph') return system === 'lymph'
  if (peel === 'skin') return system === 'skin'
  if (peel === 'fascia') return system === 'fascia'
  if (peel === 'muscle') return system === 'muscle' || system === 'organ' || system === 'vessel' || system === 'nerve'
  return system === 'bone' || system === 'organ' || system === 'vessel' || system === 'nerve'
}

export function layersIn(systems: Iterable<SystemName>): Peel[] {
  const present = new Set(systems)
  const layers: Peel[] = ['all']
  if (present.has('skin')) layers.push('skin')
  if (present.has('fascia')) layers.push('fascia')
  if (present.has('muscle') || present.has('organ') || present.has('vessel') || present.has('nerve')) layers.push('muscle')
  if (present.has('bone')) layers.push('bone')
  if (present.has('lymph')) layers.push('lymph')
  return layers
}

export function stepPeel(current: Peel, direction: -1 | 1, available: readonly Peel[]): Peel {
  const order = peelOrder.filter((layer) => available.includes(layer))
  const index = Math.max(0, order.indexOf(current))
  const next = index + direction
  if (next < 0 || next >= order.length) return order[index] ?? 'all'
  return order[next] ?? current
}
