import type { Structure } from '../catalog.ts'
import raw from '../data/comparisons.json'
import type { PackId } from './packs.ts'
import { shuffle } from './quiz.ts'

export type Comparison = {
  id: string
  pack: PackId
  title: string
  structureId: string
  scale: number
  tint: string
  offset: [number, number, number]
  note: string
}

export type PathologyView = {
  structureId: string
  scale: number
  tint: string
  offset: [number, number, number]
}

export type LateralityQuestion = {
  pack: PackId
  structureId: string
  side: 'left' | 'right'
  name: string
}

export type PathologyQuestion = {
  comparisonId: string
  showPathology: boolean
}

export const comparisons = raw as Comparison[]

export function comparisonById(id: string | null): Comparison | null {
  if (!id) return null
  return comparisons.find((item) => item.id === id) ?? null
}

export function toPathology(comparison: Comparison): PathologyView {
  return {
    structureId: comparison.structureId,
    scale: comparison.scale,
    tint: comparison.tint,
    offset: comparison.offset,
  }
}

export function lateralityPool(pack: PackId, structures: Structure[]): LateralityQuestion[] {
  const byId = new Map(structures.map((structure) => [structure.id, structure]))
  const questions: LateralityQuestion[] = []
  for (const structure of structures) {
    if (!structure.id.endsWith('_left')) continue
    if (structure.system === 'skin' || structure.system === 'fascia') continue
    const rightId = structure.id.replace(/_left$/, '_right')
    const right = byId.get(rightId)
    if (!right) continue
    questions.push(
      { pack, structureId: structure.id, side: 'left', name: structure.name },
      { pack, structureId: right.id, side: 'right', name: right.name },
    )
  }
  return questions
}

export function buildLaterality(pack: PackId, structures: Structure[], count = 6): LateralityQuestion[] {
  return shuffle(lateralityPool(pack, structures)).slice(0, count)
}

export function buildPathologyDrill(count = 5): PathologyQuestion[] {
  return shuffle(comparisons)
    .slice(0, count)
    .map((item) => ({ comparisonId: item.id, showPathology: Math.random() < 0.5 }))
}
