import type { SystemName } from '../catalog.ts'
import { packById, packs, type PackId } from './packs.ts'

export type VoicePart = {
  id: string
  name: string
  packId: PackId
  system: SystemName
  hasModel: boolean
}

export type MissingPart = {
  aliases: string[]
  speech: string
}

/** Named structures the catalog mentions but this bench does not load. */
export const MISSING_PARTS: MissingPart[] = [
  {
    aliases: ['inner ear', 'labyrinth', 'cochlea', 'semicircular canal', 'semicircular canals'],
    speech: 'No inner-ear model is loaded. The external ears are on the skull. The labyrinth scan is not commercial-OK for this bench.',
  },
]

const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

export function voiceParts(): VoicePart[] {
  const parts: VoicePart[] = []
  for (const pack of packs) {
    for (const structure of pack.structures) {
      parts.push({
        id: structure.id,
        name: structure.name,
        packId: pack.id,
        system: structure.system,
        hasModel: true,
      })
    }
  }
  return parts
}

export function partNames(parts: VoicePart[]): string {
  const seen = new Set<string>()
  const lines: string[] = []
  for (const part of parts) {
    const key = `${part.id}:${part.name}`
    if (seen.has(key)) continue
    seen.add(key)
    lines.push(`${part.id} (${part.name})`)
  }
  return lines.join(', ')
}

export function missingSpeech(query: string): string | null {
  const name = normalize(query)
  const gap = MISSING_PARTS.find((item) => item.aliases.some((alias) => normalize(alias) === name))
  return gap?.speech ?? null
}

export function lookupParts(query: string, parts: VoicePart[], packId: PackId): VoicePart[] {
  const name = normalize(query).replace(/^(the|a|an) /, '')
  if (!name) return []
  const id = name.replace(/ /g, '_')
  const inPack = parts.filter((part) => part.packId === packId)
  const exactId = inPack.filter((part) => part.id === id)
  if (exactId.length) return exactId
  const exactName = inPack.filter((part) => normalize(part.name) === name)
  if (exactName.length) return exactName
  const anyId = parts.filter((part) => part.id === id)
  if (anyId.length) return [anyId[0]!]
  const anyName = parts.filter((part) => normalize(part.name) === name)
  if (anyName.length) return [anyName[0]!]
  const partial = parts.filter((part) => normalize(part.name).includes(name))
  const local = partial.filter((part) => part.packId === packId)
  if (local.length) return local
  return partial
}

export function findPart(query: string, parts: VoicePart[], packId: PackId): VoicePart | null {
  const matches = lookupParts(query, parts, packId)
  return matches.length === 1 ? matches[0]! : null
}

export function structureNote(packId: PackId, id: string): string {
  return packById[packId].byId[id]?.note ?? ''
}
