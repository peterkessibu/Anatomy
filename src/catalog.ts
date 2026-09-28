import coverings from './data/coverings.json'
import raw from './data/catalog.json'

export type SystemName = 'bone' | 'muscle' | 'organ' | 'covering'
export type LayerName = 'skin' | 'fascia' | 'muscle' | 'bone' | 'organ'

export type Structure = {
  id: string
  name: string
  system: SystemName
  layer: LayerName
  region: string
  note: string
  neighbors: string[]
  explode: [number, number, number]
  quiz: boolean
}

type RawStructure = Omit<Structure, 'layer'> & { layer?: LayerName }

function layerFor(entry: RawStructure): LayerName {
  if (entry.layer) return entry.layer
  if (entry.system === 'bone') return 'bone'
  if (entry.system === 'muscle') return 'muscle'
  if (entry.system === 'covering') return 'skin'
  return 'organ'
}

export const catalog: Structure[] = [...(raw as RawStructure[]), ...(coverings as RawStructure[])].map((entry) => ({
  ...entry,
  layer: layerFor(entry),
}))

export const catalogById: Record<string, Structure> = Object.fromEntries(
  catalog.map((structure) => [structure.id, structure]),
)

export const systemLabel: Record<SystemName, string> = {
  bone: 'Bones',
  muscle: 'Muscles',
  organ: 'Organs',
  covering: 'Coverings',
}

export const layerOrder: LayerName[] = ['skin', 'fascia', 'muscle', 'bone']

export function layerVisible(layer: LayerName, depth: number): boolean {
  const peeled = ['skin', 'fascia', 'muscle'].slice(0, depth)
  return !peeled.includes(layer)
}

export function depthForLayer(layer: LayerName): number {
  if (layer === 'skin') return 0
  if (layer === 'fascia') return 1
  if (layer === 'muscle') return 2
  return 3
}
