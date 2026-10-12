/**
 * One Euro filter (Casiez, Roussel, Vogel). Low cutoff when the signal is
 * still, higher cutoff when it moves, so landmarks stay steady without lagging
 * a real swipe.
 */
export type OneEuroFilter = {
  minCutoff: number
  beta: number
  dCutoff: number
  x: number | null
  dx: number
  t: number | null
}

export type OneEuroOptions = {
  minCutoff?: number
  beta?: number
  dCutoff?: number
}

export function createOneEuro(options: OneEuroOptions = {}): OneEuroFilter {
  return {
    minCutoff: options.minCutoff ?? 1.1,
    beta: options.beta ?? 0.04,
    dCutoff: options.dCutoff ?? 1,
    x: null,
    dx: 0,
    t: null,
  }
}

function smoothingAlpha(cutoff: number, dtSeconds: number): number {
  const tau = 1 / (2 * Math.PI * Math.max(cutoff, 1e-4))
  return 1 / (1 + tau / dtSeconds)
}

export function stepOneEuro(filter: OneEuroFilter, value: number, timeMs: number): number {
  if (filter.x == null || filter.t == null) {
    filter.x = value
    filter.dx = 0
    filter.t = timeMs
    return value
  }
  const dt = Math.min(0.1, Math.max(1e-3, (timeMs - filter.t) / 1000))
  const dx = (value - filter.x) / dt
  const derivativeAlpha = smoothingAlpha(filter.dCutoff, dt)
  const dxHat = derivativeAlpha * dx + (1 - derivativeAlpha) * filter.dx
  const cutoff = filter.minCutoff + filter.beta * Math.abs(dxHat)
  const alpha = smoothingAlpha(cutoff, dt)
  const xHat = alpha * value + (1 - alpha) * filter.x
  filter.x = xHat
  filter.dx = dxHat
  filter.t = timeMs
  return xHat
}
