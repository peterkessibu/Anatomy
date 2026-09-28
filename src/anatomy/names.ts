/** Stable ids and readable names for Open3Dmodel skeleton nodes. */

export function slug(name: string): string {
  return name
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
}

/** Open3Dmodel marks the right side with ".r" or " right". The mirrored copy uses the left form. */
export function leftFacingName(originalName: string): string {
  return originalName.replace(/\.r\.?$/i, '.l').replace(/ right$/i, ' left')
}

export function humanizeBoneName(sourceName: string): string {
  let side: 'left' | 'right' | null = null
  let base = sourceName.trim()
  if (/\.l\.?$/i.test(base)) {
    side = 'left'
    base = base.replace(/\.l\.?$/i, '')
  } else if (/\.r\.?$/i.test(base)) {
    side = 'right'
    base = base.replace(/\.r\.?$/i, '')
  } else if (/ left$/i.test(base)) {
    side = 'left'
    base = base.replace(/ left$/i, '')
  } else if (/ right$/i.test(base)) {
    side = 'right'
    base = base.replace(/ right$/i, '')
  }
  base = base.replace(/_/g, ' ').replace(/\s+/g, ' ').trim()
  base = base.replace(/\b2d\b/g, '2nd').replace(/\b3d\b/g, '3rd')
  base = base.replace(/\bBone\b/g, 'bone')
  base = base.replace(/^Costal cart of /i, 'Costal cartilage of ')
  base = base.replace(/^Rib \((.+)\)$/i, '$1 rib')
  base = base.replace(/^(Cervical|Thoracic|Lumbar) vertebrae \((.+)\)$/i, '$2 vertebra')
  if (/^mandible bone$/i.test(base)) base = 'Mandible'
  return side ? `${base} (${side})` : base
}

/**
 * Map a skeleton node onto an existing catalog structure when one exists.
 * Bones with no catalog entry (scapula, hand, foot) stay pickable without a fake id.
 */
export function catalogIdFor(sourceName: string): string | null {
  const name = sourceName.toLowerCase()
  const side = /\.l\.?$| left$/.test(name) ? 'left' : /\.r\.?$| right$/.test(name) ? 'right' : 'mid'
  const sided = (base: string) => (side === 'mid' ? null : `${base}_${side}`)

  if (name.startsWith('humerus')) return sided('humerus')
  if (name.startsWith('radius')) return sided('radius')
  if (name.startsWith('ulna')) return sided('ulna')
  if (name.startsWith('femur')) return sided('femur')
  if (name.startsWith('patella')) return sided('patella')
  if (name.startsWith('tibia')) return sided('tibia')
  if (name.startsWith('fibula')) return sided('fibula')
  if (name.startsWith('clavicle')) return sided('clavicle')
  if (name.startsWith('rib') || name.startsWith('thoracic') || name.startsWith('costal cart')) return 'ribcage'
  if (name.startsWith('manubrium') || name.startsWith('body of sternum')) return 'sternum'
  if (name.startsWith('atlas') || name.startsWith('axis') || name.startsWith('cervical')) return 'cervical_spine'
  if (name.startsWith('lumbar') || name.startsWith('sacrum') || name.startsWith('coccyx') || name.startsWith('hip bone')) {
    return 'pelvis'
  }
  if (name.startsWith('mandible') || name.startsWith('lower ')) return 'mandible'
  if (
    /^(frontal|parietal|occipital|sphenoid|ethmoid|temporal|zygomatic|maxilla|nasal bone|vomer|lacrimal|palatine|inferior nasal|upper )/.test(
      name,
    )
  ) {
    return 'skull'
  }
  return null
}
