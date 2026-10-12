import assert from 'node:assert/strict'
import test from 'node:test'
import { base64ToPcm16, downsample, floatToPcm16, pcm16ToBase64 } from './pcm.ts'

test('downsample averages pairs from 32 kHz to 16 kHz', () => {
  const input = new Float32Array([0.2, 0.4, -0.2, -0.4, 1, 1])
  const output = downsample(input, 32000, 16000)
  assert.equal(output.length, 3)
  assert.ok(Math.abs(output[0]! - 0.3) < 1e-6)
  assert.ok(Math.abs(output[1]! + 0.3) < 1e-6)
  assert.equal(output[2], 1)
})

test('pcm16 round-trips through base64', () => {
  const pcm = floatToPcm16(new Float32Array([0, 1, -1, 0.5]))
  assert.equal(pcm[0], 0)
  assert.equal(pcm[1], 32767)
  assert.equal(pcm[2], -32768)
  const decoded = base64ToPcm16(pcm16ToBase64(pcm))
  assert.deepEqual([...decoded], [...pcm])
})
