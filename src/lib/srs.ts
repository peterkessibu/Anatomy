export type Grade = 0 | 1 | 2 | 3 | 4 | 5

export type SrsCard = {
  key: string
  pack: string
  structureId: string
  ease: number
  interval: number
  repetitions: number
  due: number
  lastGrade: Grade | null
}

const STORAGE_KEY = 'anatomy-lab.srs.v1'

export function cardKey(pack: string, structureId: string): string {
  return `${pack}:${structureId}`
}

export function gradeFromCorrect(correct: boolean): Grade {
  return correct ? 4 : 1
}

function blankCard(pack: string, structureId: string, now: number): SrsCard {
  return {
    key: cardKey(pack, structureId),
    pack,
    structureId,
    ease: 2.5,
    interval: 0,
    repetitions: 0,
    due: now,
    lastGrade: null,
  }
}

function clampGrade(grade: number): Grade {
  const rounded = Math.max(0, Math.min(5, Math.round(grade)))
  return rounded as Grade
}

/** SM-2, with failed reviews staying due immediately so they remain in Due today. */
export function scheduleCard(card: SrsCard, grade: Grade, now: number): SrsCard {
  let ease = card.ease + (0.1 - (5 - grade) * (0.08 + (5 - grade) * 0.02))
  if (ease < 1.3) ease = 1.3

  let interval = card.interval
  let repetitions = card.repetitions
  let due = now

  if (grade < 3) {
    repetitions = 0
    interval = 0
    due = now
  } else {
    if (repetitions <= 0) interval = 1
    else if (repetitions === 1) interval = 6
    else interval = Math.max(1, Math.round(interval * ease))
    repetitions += 1
    due = now + interval * 24 * 60 * 60 * 1000
  }

  return { ...card, ease, interval, repetitions, due, lastGrade: grade }
}

export function applyGrade(
  deck: Record<string, SrsCard>,
  pack: string,
  structureId: string,
  grade: number,
  now = Date.now(),
): Record<string, SrsCard> {
  const safe = clampGrade(grade)
  const key = cardKey(pack, structureId)
  const current = deck[key] ?? blankCard(pack, structureId, now)
  return { ...deck, [key]: scheduleCard(current, safe, now) }
}

export function endOfLocalDay(now: number): number {
  const date = new Date(now)
  date.setHours(23, 59, 59, 999)
  return date.getTime()
}

export function isDueToday(card: SrsCard, now = Date.now()): boolean {
  return card.due <= endOfLocalDay(now)
}

export function dueCards(deck: Record<string, SrsCard>, now = Date.now()): SrsCard[] {
  return Object.values(deck)
    .filter((card) => isDueToday(card, now))
    .sort((a, b) => a.due - b.due)
}

export function laterCards(deck: Record<string, SrsCard>, now = Date.now()): SrsCard[] {
  return Object.values(deck)
    .filter((card) => !isDueToday(card, now))
    .sort((a, b) => a.due - b.due)
}

export function scheduleLabel(card: SrsCard, now = Date.now()): string {
  if (card.due <= now || card.interval <= 0) return 'Again — still due now.'
  if (card.interval === 1) return 'Good — scheduled for tomorrow.'
  return `Good — scheduled in ${card.interval} days.`
}

export function duePhrase(card: SrsCard, now = Date.now()): string {
  if (card.due <= now) return 'Due now'
  if (isDueToday(card, now)) return 'Due today'
  const days = Math.max(1, Math.round((card.due - now) / (24 * 60 * 60 * 1000)))
  if (days === 1) return 'Tomorrow'
  return `In ${days} days`
}

export function loadDeck(): Record<string, SrsCard> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return {}
    const deck: Record<string, SrsCard> = {}
    for (const [key, value] of Object.entries(parsed)) {
      if (!value || typeof value !== 'object') continue
      const card = value as Partial<SrsCard>
      if (typeof card.pack !== 'string' || typeof card.structureId !== 'string') continue
      if (typeof card.ease !== 'number' || typeof card.interval !== 'number') continue
      if (typeof card.repetitions !== 'number' || typeof card.due !== 'number') continue
      const last = card.lastGrade
      deck[key] = {
        key,
        pack: card.pack,
        structureId: card.structureId,
        ease: card.ease,
        interval: card.interval,
        repetitions: card.repetitions,
        due: card.due,
        lastGrade: last == null ? null : clampGrade(last),
      }
    }
    return deck
  } catch {
    return {}
  }
}

export function saveDeck(deck: Record<string, SrsCard>) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(deck))
}

export function emptyDeck(): Record<string, SrsCard> {
  return {}
}
