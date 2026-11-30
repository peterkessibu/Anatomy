import { learnerContext } from '../src/lib/userProfile.ts'

/** Shared by the Vite dev route and the Convex HTTP endpoint. No Node or Vite APIs here. */

export const EXPLAIN_SYSTEM = `You are an anatomy tutor for first-year medical students.
Explain the requested structure in a calm educational tone.
Ground the answer on the catalog name and catalog note. You may add standard textbook anatomy only when it is consistent with that note.
Do not invent patient history, measurements, or citations. Do not diagnose.
If a teaching vignette is included, connect the anatomy to that vignette and do not add a diagnosis beyond what it already states.
If the student notes conflict with the catalog note, follow the catalog and mention the conflict briefly.
If a learner role is included, match the depth to that role and stay on the catalog note.
Use exactly these section labels, each followed by a short paragraph:
Location
Function
Clinical relevance
Neighboring structures`

export type ExplainRequest = {
  name: string
  note: string
  notes: string
  vignette: string
  role: string
}

function clip(value: unknown, max: number): string {
  if (typeof value !== 'string') return ''
  return value.trim().slice(0, max)
}

/** Validates the browser's body. Throws with a message the student can read. */
export function parseExplainRequest(raw: string): ExplainRequest {
  const parsed: unknown = JSON.parse(raw)
  if (!parsed || typeof parsed !== 'object') throw new Error('Expected a JSON object.')
  const body = parsed as Record<string, unknown>
  const request = {
    name: clip(body.name, 160),
    note: clip(body.note, 1200),
    notes: clip(body.notes, 2000),
    vignette: clip(body.vignette, 2000),
    role: learnerContext(clip(body.role, 40)),
  }
  if (!request.name) throw new Error('A catalog structure name is required.')
  return request
}

export function buildExplainPrompt({ name, note, notes, vignette, role }: ExplainRequest): string {
  return [
    role,
    vignette ? `Teaching vignette: ${vignette}` : '',
    `Structure: ${name}`,
    `Catalog note: ${note || '(none provided)'}`,
    `Student notes: ${notes || '(none)'}`,
    '',
    'Write the four sections now. Keep each section to a few sentences.',
  ]
    .filter((line, index) => line !== '' || index > 0)
    .join('\n')
}
