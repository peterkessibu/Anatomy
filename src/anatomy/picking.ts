/** Pinch and other non-pointer picks land here so the skeleton can focus a bone without replacing bridge.select. */
export const skeletonPicking = {
  pick: null as ((partId: string) => void) | null,
}
