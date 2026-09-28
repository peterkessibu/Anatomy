import { catalog, type Structure } from '../catalog.ts'

export type QuizQuestion = {
  answerId: string
  choiceIds: string[]
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items]
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1))
    const current = copy[index]
    copy[index] = copy[swap] as T
    copy[swap] = current as T
  }
  return copy
}

function distractorsFor(answer: Structure): Structure[] {
  const sameSystem = shuffle(catalog.filter((item) => item.id !== answer.id && item.system === answer.system))
  const picked = sameSystem.slice(0, 3)
  if (picked.length >= 3) return picked
  for (const extra of shuffle(catalog.filter((item) => item.id !== answer.id))) {
    if (picked.some((item) => item.id === extra.id)) continue
    picked.push(extra)
    if (picked.length === 3) break
  }
  return picked
}

export function buildQuiz(count = 8): QuizQuestion[] {
  const pool = catalog.filter((item) => item.quiz)
  return shuffle(pool)
    .slice(0, count)
    .map((answer) => ({
      answerId: answer.id,
      choiceIds: shuffle([answer, ...distractorsFor(answer)]).map((item) => item.id),
    }))
}
