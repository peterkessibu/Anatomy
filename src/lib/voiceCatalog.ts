import { packById, packs, type PackId } from './packs.ts'
import type { VoicePart } from './voiceParts.ts'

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

export function structureNote(packId: PackId, id: string): string {
  return packById[packId].byId[id]?.note ?? ''
}
