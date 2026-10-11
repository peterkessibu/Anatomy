import raw from './data/catalog.json'

export type SystemName = 'bone' | 'muscle' | 'organ' | 'vessel' | 'nerve' | 'fascia' | 'skin' | 'lymph'

export type BodySex = 'male' | 'female'

export type Structure = {
  id: string
  name: string
  system: SystemName
  region: string
  note: string
  neighbors: string[]
  explode: [number, number, number]
  quiz: boolean
  /** Set only for organs that belong to one sex. Shared organs omit it. */
  sex?: BodySex
}

export function matchesSex(sex: BodySex | undefined, body: BodySex): boolean {
  return !sex || sex === body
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
  lymph: 'Lymph',
}

export const systemOrder: SystemName[] = ['bone', 'muscle', 'organ', 'vessel', 'nerve', 'lymph', 'fascia', 'skin']
