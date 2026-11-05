export const MAMBO_CLICK_LINES = [
  "I'm Mambo. Try: dissect the heart.",
  'Right hand moves the model. Left hand gives commands.',
  'Point and flick to peel a layer.',
] as const

export function nextMamboLine(index: number): { index: number; line: string } {
  const next = (index + 1) % MAMBO_CLICK_LINES.length
  return { index: next, line: MAMBO_CLICK_LINES[next] ?? MAMBO_CLICK_LINES[0] }
}

export function mamboReply(input: string): string {
  const text = input.trim().toLowerCase().replace(/\s+/g, ' ')
  if (!text) return 'Type a question. Try “Mambo, dissect the heart.”'
  if (text.includes('heart')) {
    return 'The heart sits in the middle mediastinum, apex toward the left. I would peel to muscle, then open the chambers: right atrium, right ventricle, left atrium, left ventricle.'
  }
  if (text.includes('deeper') || text.includes('peel') || text.includes('layer')) {
    return 'One layer at a time: skin, fascia, muscle, then bone. A downward flick peels the same way on the bench.'
  }
  if (text.includes('hello') || text.includes('hey') || text === 'mambo') {
    return "I'm here. Ask me to dissect a part, or get started and I'll meet you in the lab."
  }
  if (text.includes('hand') || text.includes('gesture')) {
    return 'Use both hands. Your right hand moves the model; your left gives commands: peace for labels, OK for details, thumbs up to focus. Pull both hands apart to explode it.'
  }
  return 'I can walk through a part once you are in the lab. Try “Mambo, dissect the heart.”'
}
