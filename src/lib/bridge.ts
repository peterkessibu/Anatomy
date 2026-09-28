export const bridge = {
  orbit: null as ((dx: number, dy: number) => void) | null,
  zoom: null as ((delta: number) => void) | null,
  explode: null as ((value: number) => void) | null,
  select: null as (() => void) | null,
  reset: null as (() => void) | null,
  peel: null as ((direction: -1 | 1) => void) | null,
}
