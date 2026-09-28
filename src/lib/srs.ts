export type Grade = 'again' | 'hard' | 'good' | 'easy'

export type SrsCard = {
  ease: number
  interval: number
  repetitions: number
  due: number
}

export type Deck = Record<string, SrsCard>

const STORAGE_KEY = 'anatomy-lab.srs.v1'
const DAY = 24 * 60 * 60 * 1000

export function loadDeck(): Deck {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return {}
    const deck: Deck = {}
    for (const [id, value] of Object.entries(parsed)) {
      if (!value || typeof value !== 'object') continue
      const card = value as Partial<SrsCard>
      if (typeof card.due !== 'number' || typeof card.ease !== 'number') continue
      deck[id] = {
        ease: card.ease,
        interval: typeof card.interval === 'number' ? card.interval : 0,
        repetitions: typeof card.repetitions === 'number' ? card.repetitions : 0,
        due: card.due,
      }
    }
    return deck
  } catch {
    return {}
  }
}

export function saveDeck(deck: Deck) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(deck))
}

export function freshCard(now = Date.now()): SrsCard {
  return { ease: 2.5, interval: 0, repetitions: 0, due: now }
}

export function schedule(existing: SrsCard | undefined, grade: Grade, now = Date.now()): SrsCard {
  const ease0 = existing?.ease ?? 2.5
  const reps0 = existing?.repetitions ?? 0
  const interval0 = existing?.interval ?? 0

  if (grade === 'again') {
    return {
      ease: Math.max(1.3, ease0 - 0.2),
      interval: 0,
      repetitions: 0,
      due: now + 10 * 60 * 1000,
    }
  }

  if (grade === 'hard') {
    const interval = Math.max(0.5, interval0 > 0 ? interval0 * 1.2 : 0.5)
    return {
      ease: Math.max(1.3, ease0 - 0.15),
      interval,
      repetitions: Math.max(reps0, 1),
      due: now + interval * DAY,
    }
  }

  const quality = grade === 'easy' ? 5 : 4
  const ease = Math.max(1.3, ease0 + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)))
  let interval: number
  if (reps0 <= 0) interval = grade === 'easy' ? 4 : 1
  else if (reps0 === 1) interval = grade === 'easy' ? 8 : 6
  else interval = interval0 * ease * (grade === 'easy' ? 1.3 : 1)
  return {
    ease,
    interval,
    repetitions: reps0 + 1,
    due: now + interval * DAY,
  }
}

export function dueIds(deck: Deck, allowed: string[] | null, now = Date.now()): string[] {
  return Object.entries(deck)
    .filter(([id, card]) => card.due <= now && (allowed === null || allowed.includes(id)))
    .sort((a, b) => a[1].due - b[1].due)
    .map(([id]) => id)
}

export function gradeFromQuiz(correct: boolean): Grade {
  return correct ? 'good' : 'again'
}
