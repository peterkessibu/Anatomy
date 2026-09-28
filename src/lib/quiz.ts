import type { Structure } from '../catalog.ts'

export type QuizKind = 'name' | 'side'

export type QuizQuestion = {
  kind: QuizKind
  answerId: string
  choiceIds: string[]
  correctChoice: string
  prompt: string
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

function distractorsFor(answer: Structure, pool: Structure[]): Structure[] {
  const sameSystem = shuffle(pool.filter((item) => item.id !== answer.id && item.system === answer.system))
  const picked = sameSystem.slice(0, 3)
  if (picked.length >= 3) return picked
  for (const extra of shuffle(pool.filter((item) => item.id !== answer.id))) {
    if (picked.some((item) => item.id === extra.id)) continue
    picked.push(extra)
    if (picked.length === 3) break
  }
  return picked
}

export function buildQuiz(pool: Structure[], count = 8): QuizQuestion[] {
  const quizPool = pool.filter((item) => item.quiz && item.system !== 'covering')
  const source = quizPool.length >= 4 ? quizPool : pool.filter((item) => item.system !== 'covering')
  return shuffle(source)
    .slice(0, Math.min(count, source.length))
    .map((answer) => ({
      kind: 'name',
      answerId: answer.id,
      choiceIds: shuffle([answer, ...distractorsFor(answer, source)]).map((item) => item.id),
      correctChoice: answer.id,
      prompt: 'Name the highlighted structure',
    }))
}

export function buildSideQuiz(pool: Structure[], count = 6): QuizQuestion[] {
  const bilateral = pool.filter((item) => item.system !== 'covering' && /_(left|right)$/.test(item.id))
  return shuffle(bilateral)
    .slice(0, Math.min(count, bilateral.length))
    .map((answer) => ({
      kind: 'side',
      answerId: answer.id,
      choiceIds: shuffle(['left', 'right']),
      correctChoice: answer.id.endsWith('_left') ? 'left' : 'right',
      prompt: 'Which side is highlighted?',
    }))
}

export function choiceLabel(question: QuizQuestion, choiceId: string, nameOf: (id: string) => string): string {
  if (question.kind === 'side') return choiceId === 'left' ? 'Left' : 'Right'
  return nameOf(choiceId)
}
