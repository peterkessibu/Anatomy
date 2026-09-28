import raw from './data/catalog.json'

export type SystemName = 'bone' | 'muscle' | 'organ' | 'vessel' | 'nerve' | 'fascia' | 'skin'

export type Structure = {
  id: string
  name: string
  system: SystemName
  region: string
  note: string
  neighbors: string[]
  explode: [number, number, number]
  quiz: boolean
}

export const catalog = raw as Structure[]

export const catalogById: Record<string, Structure> = Object.fromEntries(
  catalog.map((structure) => [structure.id, structure]),
)

export const systemLabel: Record<SystemName, string> = {
  bone: 'Bones',
  muscle: 'Muscles',
  organ: 'Organs',
  vessel: 'Vessels',
  nerve: 'Nerves',
  fascia: 'Fascia',
  skin: 'Skin',
}

export const systemOrder: SystemName[] = ['bone', 'muscle', 'organ', 'vessel', 'nerve', 'fascia', 'skin']
