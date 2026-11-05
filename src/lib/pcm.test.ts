import assert from 'node:assert/strict'
import test from 'node:test'
import { downsample, floatToPcm16, pcm16Chunker } from './pcm.ts'

test('downsample averages pairs from 32 kHz to 16 kHz', () => {
  const input = new Float32Array([0.2, 0.4, -0.2, -0.4, 1, 1])
  const output = downsample(input, 32000, 16000)
  assert.equal(output.length, 3)
  assert.ok(Math.abs(output[0]! - 0.3) < 1e-6)
  assert.ok(Math.abs(output[1]! + 0.3) < 1e-6)
  assert.equal(output[2], 1)
})

test('floatToPcm16 clamps to the 16-bit range', () => {
  const pcm = floatToPcm16(new Float32Array([0, 1, -1, 2]))
  assert.deepEqual([...pcm], [0, 32767, -32768, 32767])
})

test('the chunker carries a split sample into the next frame', () => {
  const source = new Int16Array([1, -2, 300, -32768])
  const bytes = new Uint8Array(source.buffer)
  const next = pcm16Chunker()
  const first = next(bytes.slice(0, 3).buffer)
  const second = next(bytes.slice(3).buffer)
  assert.deepEqual([...first], [1])
  assert.deepEqual([...second], [-2, 300, -32768])
})
