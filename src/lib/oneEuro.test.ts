import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createOneEuro, stepOneEuro } from './oneEuro.ts'

function sequence(filter: ReturnType<typeof createOneEuro>, values: number[], dt = 16): number[] {
  return values.map((value, index) => stepOneEuro(filter, value, index * dt))
}

test('a still signal stays still', () => {
  const filter = createOneEuro({ minCutoff: 1, beta: 0.05, dCutoff: 1 })
  const out = sequence(filter, Array.from({ length: 20 }, () => 0.4))
  assert.ok(out.every((value) => Math.abs(value - 0.4) < 1e-6))
})

test('noise is reduced and a step is still followed', () => {
  const filter = createOneEuro({ minCutoff: 1, beta: 0.007, dCutoff: 1 })
  let seed = 7
  const next = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const noisy: number[] = []
  const smooth: number[] = []
  for (let index = 0; index < 80; index += 1) {
    const value = (index < 40 ? 0 : 1) + (next() - 0.5) * 0.5
    noisy.push(value)
    smooth.push(stepOneEuro(filter, value, index * 16))
  }
  const variance = (values: number[], from: number, to: number) => {
    const slice = values.slice(from, to)
    const mean = slice.reduce((sum, value) => sum + value, 0) / slice.length
    return slice.reduce((sum, value) => sum + (value - mean) ** 2, 0) / slice.length
  }
  assert.ok(variance(smooth, 8, 36) < variance(noisy, 8, 36) * 0.35)
  const settled = smooth.slice(68)
  const mean = settled.reduce((sum, value) => sum + value, 0) / settled.length
  assert.ok(mean > 0.7 && mean < 1.25)
})

test('a higher beta tracks a fast ramp more closely', () => {
  const ramp = Array.from({ length: 40 }, (_, index) => index * 0.08)
  const low = sequence(createOneEuro({ minCutoff: 0.8, beta: 0, dCutoff: 1 }), ramp)
  const high = sequence(createOneEuro({ minCutoff: 0.8, beta: 0.8, dCutoff: 1 }), ramp)
  const lag = (values: number[]) => values.reduce((sum, value, index) => sum + Math.abs(ramp[index]! - value), 0)
  assert.ok(lag(high) < lag(low))
})
