import type { SystemName } from '../catalog.ts'

/** Open3Dmodel groups are named like "Forearm - arteries" or "Bones_right". */
export function systemFromGroup(groupName: string): SystemName {
  const name = groupName.toLowerCase()
  if (name.includes('arter') || name.includes('vein')) return 'vessel'
  if (name.includes('nerve')) return 'nerve'
  if (name.includes('muscle')) return 'muscle'
  if (name.includes('ligament') || name.includes('capsule')) return 'bone'
  if (name.includes('fascia') || name.includes('bursa') || name.includes('synov')) return 'fascia'
  if (name.includes('cartilage') || name.includes('bone')) return 'bone'
  if (name.includes('skin')) return 'skin'
  if (name.includes('lymph')) return 'lymph'
  return 'organ'
}
