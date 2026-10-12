import assert from 'node:assert/strict'
import test from 'node:test'
import { commandToTool, planTool, type VoiceContext } from './voiceActions.ts'
import type { VoicePart } from './voiceParts.ts'

const parts: VoicePart[] = [
  { id: 'heart', name: 'Heart', packId: 'full', system: 'organ', hasModel: true },
  { id: 'spleen', name: 'Spleen', packId: 'full', system: 'organ', hasModel: true },
  { id: 'skull', name: 'Skull', packId: 'full', system: 'bone', hasModel: true },
  { id: 'hv_right_atrium', name: 'Right atrium', packId: 'heart', system: 'organ', hasModel: true },
]

function context(patch: Partial<VoiceContext> = {}): VoiceContext {
  return {
    parts,
    packId: 'full',
    selectedId: 'skull',
    pointedId: null,
    peel: 'bone',
    explode: 0,
    noteFor: () => 'Muscular pump in the middle mediastinum.',
    ...patch,
  }
}

test('dissect the heart peels, explodes, labels, and flies to it', () => {
  const call = commandToTool('dissect the heart')
  assert.equal(call?.name, 'dissect')
  const plan = planTool('dissect', { part: 'heart', depth: 'mid' }, context())
  assert.equal(plan.ok, true)
  assert.deepEqual(plan.actions.map((action) => action.type), ['select', 'peel', 'explode', 'labels', 'isolate', 'focus'])
  assert.equal(plan.actions[0]?.type === 'select' && plan.actions[0].id, 'heart')
  assert.equal(plan.actions[1]?.type === 'peel' && plan.actions[1].layer, 'muscle')
  assert.equal(plan.actions[2]?.type === 'explode' && plan.actions[2].value, 0.65)
  assert.equal(plan.actions[3]?.type === 'labels' && plan.actions[3].on, true)
  assert.match(plan.speech, /heart/i)
})

test('a chamber switches to the heart pack', () => {
  const plan = planTool('dissect', { part: 'right atrium' }, context())
  assert.equal(plan.actions[0]?.type === 'pack' && plan.actions[0].packId, 'heart')
  assert.equal(plan.actions[1]?.type === 'select' && plan.actions[1].id, 'hv_right_atrium')
})

test('an unknown part and the labyrinth stay honest', () => {
  const missing = planTool('dissect', { part: 'appendix' }, context())
  assert.equal(missing.ok, false)
  assert.equal(missing.actions.length, 0)
  assert.match(missing.speech, /No model is loaded for appendix/)
  const ear = planTool('focus', { part: 'cochlea' }, context())
  assert.match(ear.speech, /No inner-ear model/)
  assert.equal(ear.actions.length, 0)
})

test('dissect this follows the finger', () => {
  const call = commandToTool('dissect this')
  assert.equal(call?.name, 'dissect')
  assert.equal(call?.args.part, 'this')
  const plan = planTool(call!.name, call!.args, context({ pointedId: 'heart', selectedId: 'skull' }))
  assert.equal(plan.actions.some((action) => action.type === 'select' && action.id === 'heart'), true)
  const phrase = commandToTool('dissect this part')
  const followed = planTool(phrase!.name, phrase!.args, context({ pointedId: 'spleen', selectedId: 'skull' }))
  assert.equal(followed.actions.some((action) => action.type === 'select' && action.id === 'spleen'), true)
})

test('this uses the pointer, then the selection', () => {
  const pointed = planTool('explain', { part: 'this' }, context({ pointedId: 'heart', selectedId: 'skull' }))
  assert.equal(pointed.actions.some((action) => action.type === 'explain' && action.id === 'heart'), true)
  const selected = planTool('dissect', { part: 'here' }, context({ selectedId: 'spleen', pointedId: null }))
  assert.equal(selected.actions.some((action) => action.type === 'select' && action.id === 'spleen'), true)
  const empty = planTool('dissect', { part: 'this' }, context({ selectedId: null, pointedId: null }))
  assert.match(empty.speech, /Point at a part/)
})

test('go deeper, put it back, and a plain explain', () => {
  const deeper = planTool('deeper', {}, context({ selectedId: 'heart', explode: 0.65, peel: 'muscle' }))
  assert.equal(deeper.actions.some((action) => action.type === 'explode' && action.value > 0.65), true)
  const back = commandToTool('put it back')
  assert.equal(back?.name, 'reset')
  const reset = planTool('reset', {}, context())
  assert.equal(reset.actions.some((action) => action.type === 'explode' && action.value === 0), true)
  const explain = planTool('explain', { part: 'heart' }, context())
  assert.match(explain.speech, /middle mediastinum/)
})
