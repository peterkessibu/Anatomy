import raw from '../data/cases.json'
import type { PackId } from './packs.ts'

export type LabCase = {
  id: string
  pack: PackId
  title: string
  vignette: string
  focusId: string
  relatedIds: string[]
  teaching: string
}

export const labCases = raw as LabCase[]

export function caseById(id: string | null): LabCase | null {
  if (!id) return null
  return labCases.find((item) => item.id === id) ?? null
}
