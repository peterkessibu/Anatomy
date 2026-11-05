import type { Peel } from './layers.ts'
import type { PackId } from './packs.ts'
import { lookupParts, missingSpeech, type VoicePart } from './voiceParts.ts'

export type VoiceContext = {
  parts: VoicePart[]
  packId: PackId
  selectedId: string | null
  pointedId: string | null
  peel: Peel
  explode: number
  noteFor?: (packId: PackId, id: string) => string
}

export type VoiceAction =
  | { type: 'pack'; packId: PackId }
  | { type: 'select'; id: string }
  | { type: 'focus'; id: string }
  | { type: 'peel'; layer: Peel }
  | { type: 'explode'; value: number }
  | { type: 'labels'; on: boolean }
  | { type: 'isolate'; on: boolean }
  | { type: 'reset' }
  | { type: 'zoom'; delta: number }
  | { type: 'rotate'; delta: number }
  | { type: 'explain'; id: string }

export type VoicePlan = {
  ok: boolean
  speech: string
  actions: VoiceAction[]
  /** The full catalog note, for the tutor to teach from. */
  note?: string
}

export type ToolCall = {
  name: string
  args: Record<string, unknown>
}

const HERE = new Set(['this', 'here', 'that', 'it', 'this part'])

function clean(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(the|a|an) /, '')
    .replace(/ part$/, '')
}

function layerFor(system: VoicePart['system']): Peel {
  if (system === 'bone') return 'bone'
  if (system === 'skin') return 'skin'
  if (system === 'fascia') return 'fascia'
  if (system === 'lymph') return 'lymph'
  return 'muscle'
}

function explodeFor(depth: unknown): number {
  if (depth === 'shallow') return 0.35
  if (depth === 'deep') return 1
  return 0.65
}

function none(speech: string): VoicePlan {
  return { ok: false, speech, actions: [] }
}

function resolvePart(raw: unknown, context: VoiceContext): { part: VoicePart } | { speech: string } {
  const text = typeof raw === 'string' ? raw.trim() : ''
  const gap = text ? missingSpeech(text) : null
  if (gap) return { speech: gap }
  const token = clean(text)
  if (!token || HERE.has(token)) {
    const id = context.pointedId ?? context.selectedId
    if (!id) return { speech: 'Point at a part or select one, then try again.' }
    const part = context.parts.find((item) => item.id === id && item.packId === context.packId)
      ?? context.parts.find((item) => item.id === id)
    if (!part?.hasModel) return { speech: 'The current selection has no model.' }
    return { part }
  }
  const matches = lookupParts(text, context.parts, context.packId)
  if (matches.length > 1) {
    const names = [...new Set(matches.map((part) => part.name))].slice(0, 4).join(' or ')
    return { speech: `Which one: ${names}?` }
  }
  const part = matches[0]
  if (!part) return { speech: `No model is loaded for ${text}.` }
  if (!part.hasModel) return { speech: `${part.name} has no model on this bench.` }
  return { part }
}

function approach(part: VoicePart, context: VoiceContext, explode: number, isolate: boolean): VoiceAction[] {
  const actions: VoiceAction[] = []
  if (part.packId !== context.packId) actions.push({ type: 'pack', packId: part.packId })
  actions.push(
    { type: 'select', id: part.id },
    { type: 'peel', layer: layerFor(part.system) },
    { type: 'explode', value: explode },
    { type: 'labels', on: true },
    { type: 'isolate', on: isolate },
    { type: 'focus', id: part.id },
  )
  return actions
}

function stringArg(args: Record<string, unknown>, key: string): string {
  const value = args[key]
  return typeof value === 'string' ? value : ''
}

export function planTool(name: string, args: Record<string, unknown>, context: VoiceContext): VoicePlan {
  if (name === 'reset') {
    return {
      ok: true,
      speech: 'Putting the view back.',
      actions: [
        { type: 'reset' },
        { type: 'isolate', on: false },
        { type: 'explode', value: 0 },
        { type: 'peel', layer: 'all' },
      ],
    }
  }
  if (name === 'label') {
    const on = args.on !== false && args.on !== 'off'
    return { ok: true, speech: on ? 'Labels on.' : 'Labels off.', actions: [{ type: 'labels', on }] }
  }
  if (name === 'zoom') {
    const inward = args.direction !== 'out'
    return { ok: true, speech: inward ? 'Zooming in.' : 'Zooming out.', actions: [{ type: 'zoom', delta: inward ? 0.18 : -0.18 }] }
  }
  if (name === 'rotate') {
    const left = args.direction === 'left'
    return { ok: true, speech: left ? 'Turning left.' : 'Turning right.', actions: [{ type: 'rotate', delta: left ? 0.45 : -0.45 }] }
  }
  if (name === 'peel') {
    const layer = stringArg(args, 'layer')
    const known: Peel[] = ['all', 'skin', 'fascia', 'muscle', 'bone', 'lymph']
    if (!known.includes(layer as Peel)) return none('Say which layer: skin, fascia, muscle, bone, lymph, or all.')
    const restore = layer === 'all'
    return {
      ok: true,
      speech: restore ? 'Restoring the layers.' : `Peeling to ${layer}.`,
      actions: [{ type: 'peel', layer: layer as Peel }],
    }
  }
  if (name === 'explode') {
    const raw = typeof args.amount === 'number' ? args.amount : Number(args.amount)
    const value = Number.isFinite(raw) ? Math.max(0, Math.min(1, raw)) : 0.65
    return { ok: true, speech: value === 0 ? 'Closing the explode.' : 'Pulling the layers apart.', actions: [{ type: 'explode', value }] }
  }
  if (name === 'deeper') {
    const id = context.pointedId ?? context.selectedId
    if (!id) return none('Select a part before going deeper.')
    const part = context.parts.find((item) => item.id === id && item.packId === context.packId)
    if (!part) return none('The current selection has no model.')
    const value = Math.min(1, context.explode + 0.3)
    const isolate = value >= 0.95
    return {
      ok: true,
      speech: isolate ? `Isolating the ${part.name.toLowerCase()}.` : `Going deeper on the ${part.name.toLowerCase()}.`,
      actions: approach(part, context, value, isolate),
    }
  }

  const partArg = args.part ?? args.name ?? args.target
  const resolved = resolvePart(partArg, context)
  if ('speech' in resolved) return none(resolved.speech)
  const part = resolved.part

  if (name === 'focus' || name === 'select') {
    const actions: VoiceAction[] = []
    if (part.packId !== context.packId) actions.push({ type: 'pack', packId: part.packId })
    actions.push({ type: 'select', id: part.id })
    if (name === 'focus') actions.push({ type: 'focus', id: part.id })
    return { ok: true, speech: name === 'focus' ? `Looking at the ${part.name.toLowerCase()}.` : `Selected the ${part.name.toLowerCase()}.`, actions }
  }
  if (name === 'explain') {
    const note = (context.noteFor?.(part.packId, part.id) ?? '').replace(/\s+/g, ' ').trim()
    const speech = note
      ? `${part.name}. ${note.length > 320 ? `${note.slice(0, 317)}…` : note}`
      : `${part.name} is on the model. The catalog has no note for it.`
    const actions: VoiceAction[] = []
    if (part.packId !== context.packId) actions.push({ type: 'pack', packId: part.packId })
    actions.push({ type: 'select', id: part.id }, { type: 'focus', id: part.id }, { type: 'explain', id: part.id })
    return { ok: true, speech, actions, ...(note ? { note } : {}) }
  }
  if (name === 'dissect') {
    const depth = args.depth === 'shallow' || args.depth === 'deep' ? args.depth : 'mid'
    const isolate = depth === 'deep'
    return {
      ok: true,
      speech: `Dissecting the ${part.name.toLowerCase()}. Layers peel back, the meshes separate, and the label stays on.`,
      actions: approach(part, context, explodeFor(depth), isolate),
    }
  }
  return none('That voice action is not available.')
}

export function commandToTool(text: string): ToolCall | null {
  const cleaned = text.trim().toLowerCase().replace(/[.?!]+$/g, '').replace(/\s+/g, ' ')
  if (/^(put it back|restore|reset( the view)?)$/.test(cleaned)) return { name: 'reset', args: {} }
  if (/^(go deeper|deeper|dissect deeper)$/.test(cleaned)) return { name: 'deeper', args: {} }
  if (/^(what'?s this|what is this|explain( this| here)?)$/.test(cleaned)) return { name: 'explain', args: { part: 'this' } }
  const dissect = cleaned.match(/^(?:please )?dissect(?: the)? (.+)$/)
  if (dissect?.[1]) return { name: 'dissect', args: { part: dissect[1], depth: 'mid' } }
  const focus = cleaned.match(/^(?:focus|show me|look at)(?: the)? (.+)$/)
  if (focus?.[1]) return { name: 'focus', args: { part: focus[1] } }
  if (/^zoom in$/.test(cleaned)) return { name: 'zoom', args: { direction: 'in' } }
  if (/^zoom out$/.test(cleaned)) return { name: 'zoom', args: { direction: 'out' } }
  if (/^turn left$/.test(cleaned)) return { name: 'rotate', args: { direction: 'left' } }
  if (/^turn right$/.test(cleaned)) return { name: 'rotate', args: { direction: 'right' } }
  if (/^labels on$/.test(cleaned)) return { name: 'label', args: { on: true } }
  if (/^labels off$/.test(cleaned)) return { name: 'label', args: { on: false } }
  return null
}
