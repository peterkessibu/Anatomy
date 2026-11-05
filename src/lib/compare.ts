/** A schematic finding drawn on one structure: scaled, tinted, and nudged. The model still supports it. */
export type PathologyView = {
  structureId: string
  scale: number
  tint: string
  offset: [number, number, number]
}
