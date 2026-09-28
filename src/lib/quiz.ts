import type { Structure } from '../catalog.ts'
import type { PackId } from './packs.ts'

export type QuizQuestion = {
  pack: PackId
  answerId: string
  choiceIds: string[]
}

export function shuffle<T>(items: T[]): T[] {
  const copy = [...items]
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1))
    const current = copy[index]
    copy[index] = copy[swap] as T
    copy[swap] = current as T
  }
  return copy
}

function distractorsFor(structures: Structure[], answer: Structure): Structure[] {
  const sameSystem = shuffle(structures.filter((item) => item.id !== answer.id && item.system === answer.system))
  const picked = sameSystem.slice(0, 3)
  if (picked.length >= 3) return picked
  for (const extra of shuffle(structures.filter((item) => item.id !== answer.id))) {
    if (picked.some((item) => item.id === extra.id)) continue
    picked.push(extra)
    if (picked.length === 3) break
  }
  return picked
}

export function questionFor(pack: PackId, structures: Structure[], answerId: string): QuizQuestion | null {
  const answer = structures.find((item) => item.id === answerId)
  if (!answer) return null
  const choices = distractorsFor(structures, answer)
  if (!choices.length) return null
  return {
    pack,
    answerId,
    choiceIds: shuffle([answer, ...choices]).map((item) => item.id),
  }
}

export function buildQuiz(pack: PackId, structures: Structure[], count = 8): QuizQuestion[] {
  const pool = structures.filter((item) => item.quiz)
  return shuffle(pool)
    .slice(0, count)
    .map((answer) => questionFor(pack, structures, answer.id))
    .filter((question): question is QuizQuestion => question !== null)
}
