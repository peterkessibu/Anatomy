export const bridge = {
  orbit: null as ((dx: number, dy: number) => void) | null,
  zoom: null as ((delta: number) => void) | null,
  twist: null as ((delta: number) => void) | null,
  dolly: null as ((delta: number) => void) | null,
  explode: null as ((value: number) => void) | null,
  select: null as (() => void) | null,
  reset: null as (() => void) | null,
  peel: null as ((direction: -1 | 1) => void) | null,
  labels: null as (() => string) | null,
  cyclePack: null as (() => string) | null,
  structure: null as ((direction: -1 | 1) => string) | null,
  details: null as (() => string) | null,
  isolate: null as (() => string) | null,
  focusSelected: null as (() => string) | null,
  focus: null as ((id: string) => void) | null,
  listen: null as ((active: boolean) => void) | null,
  aim: null as ((x: number, y: number) => string | null) | null,
  /** The 3D view reports the catalog id under the pointer, or null when it leaves a part. */
  hover: null as ((id: string | null) => void) | null,
  /** Set while voice is listening. Makes Mambo say a line; false if it could not speak now. */
  voiceOffer: null as ((text: string) => boolean) | null,
}
