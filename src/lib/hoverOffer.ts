/** How long the pointer has to rest on one part before Mambo offers to explain it. */
export const HOVER_DWELL_MS = 1200
/** Quiet time between two offers, so sweeping across the model does not chain questions. */
export const OFFER_COOLDOWN_MS = 9000

export type HoverOffer = {
  /** True when Mambo may ask about this part now. */
  canOffer: (id: string, now: number) => boolean
  /** Call once Mambo actually spoke the offer. */
  record: (id: string, now: number) => void
  /** Forget earlier offers, for a new voice session. */
  reset: () => void
}

/** Decides when a hovered part earns a spoken "want to know more?". Each part is offered once per session. */
export function createHoverOffer(cooldownMs = OFFER_COOLDOWN_MS): HoverOffer {
  const offered = new Set<string>()
  let lastAt = Number.NEGATIVE_INFINITY
  return {
    canOffer: (id, now) => !offered.has(id) && now - lastAt >= cooldownMs,
    record(id, now) {
      offered.add(id)
      lastAt = now
    },
    reset() {
      offered.clear()
      lastAt = Number.NEGATIVE_INFINITY
    },
  }
}

export function offerLine(name: string): string {
  return `That's the ${name.toLowerCase()}. Want me to tell you more about it?`
}
