import assert from 'node:assert/strict'
import test from 'node:test'
import { INPUT_SAMPLE_RATE, LISTEN_MODEL, OUTPUT_SAMPLE_RATE, SPEAK_MODEL, agentSettings } from './voiceModel.ts'

test('agent settings carry the prompt, the functions, and raw 16-bit audio both ways', () => {
  const functions = [{ name: 'reset', description: 'Put the view back.', parameters: { type: 'object' as const, properties: {} } }]
  const settings = agentSettings('Be brief.', functions)
  assert.equal(settings.type, 'Settings')
  assert.deepEqual(settings.audio.input, { encoding: 'linear16', sample_rate: INPUT_SAMPLE_RATE })
  assert.deepEqual(settings.audio.output, { encoding: 'linear16', sample_rate: OUTPUT_SAMPLE_RATE, container: 'none' })
  assert.equal(settings.agent.listen.provider.model, LISTEN_MODEL)
  assert.equal(settings.agent.speak.provider.model, SPEAK_MODEL)
  assert.equal(settings.agent.think.prompt, 'Be brief.')
  assert.deepEqual(settings.agent.think.functions, functions)
  assert.equal(JSON.stringify(settings).includes('endpoint'), false)
})
