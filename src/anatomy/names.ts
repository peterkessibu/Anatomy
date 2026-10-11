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
  let base = sourceName.replace(/[\u200b\u200c\u200d\ufeff]/g, '').trim()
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
  } else if (/\)r$/i.test(base)) {
    side = 'right'
    base = base.replace(/r$/i, '')
  } else if (/\)l$/i.test(base)) {
    side = 'left'
    base = base.replace(/l$/i, '')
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

function sideOf(name: string): 'left' | 'right' | 'mid' {
  const spaced = name.toLowerCase().replace(/_/g, ' ')
  if (/\.l\.?$/i.test(spaced) || /(^| )left( |$)/i.test(spaced)) return 'left'
  if (/\.r\.?$/i.test(spaced) || /(^| )right( |$)/i.test(spaced)) return 'right'
  return 'mid'
}

function sided(base: string, side: 'left' | 'right' | 'mid'): string | null {
  if (side === 'mid') return null
  return `${base}_${side}`
}

/** Map an Open3Dmodel mesh onto the catalog ids for the pack that is open. */
export function catalogIdForRegion(
  sourceName: string,
  region: 'upper-limb' | 'lower-limb' | 'skull' | 'heart' | 'neuro' | 'full',
  system: 'bone' | 'muscle' | 'vessel' | 'nerve' | 'fascia' | 'organ' | 'skin' | 'lymph',
): string | null {
  // GLTFLoader stores spaces as underscores. Match the readable name.
  const name = sourceName
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\.(r|l)\.?$/i, '')
    .replace(/ (left|right)$/i, '')
    .trim()
  const side = sideOf(sourceName)

  if (region === 'upper-limb') {
    if (system === 'bone') {
      if (name.startsWith('humerus')) return sided('ul_humerus', side)
      if (name.startsWith('radius')) return sided('ul_radius', side)
      if (name.startsWith('ulna')) return sided('ul_ulna', side)
      if (name.startsWith('clavicle')) return sided('ul_clavicle', side)
      if (name.startsWith('scapula')) return sided('ul_scapula', side)
      if (/scaphoid|lunate|triquetrum|pisiform|trapezium|trapezoid|capitate|hamate/.test(name)) {
        return sided('ul_carpus', side)
      }
      if (name.includes('metacarpal')) return sided('ul_metacarpals', side)
      if (name.includes('phalanx') || name.includes('sesamoid')) return sided('ul_phalanges', side)
    }
    if (system === 'muscle') {
      if (name.includes('deltoid')) return sided('ul_deltoid', side)
      if (name.includes('biceps')) return sided('ul_biceps', side)
      if (name.includes('triceps')) return sided('ul_triceps', side)
    }
    if (system === 'vessel' && name.includes('brachial artery')) return sided('ul_brachial_artery', side)
    if (system === 'nerve' && name.includes('median nerve')) return sided('ul_median_nerve', side)
    return null
  }

  if (region === 'lower-limb') {
    if (system === 'bone') {
      if (name.startsWith('hip bone')) return sided('ll_hip', side)
      if (name.startsWith('femur')) return sided('ll_femur', side)
      if (name.startsWith('patella')) return sided('ll_patella', side)
      if (name.startsWith('tibia')) return sided('ll_tibia', side)
      if (name.startsWith('fibula')) return sided('ll_fibula', side)
      if (/calcaneus|talus|navicular|cuneiform|cuboid/.test(name)) return sided('ll_tarsus', side)
      if (name.includes('metatarsal')) return sided('ll_metatarsals', side)
      if (name.includes('phalanx') || name.includes('sesamoid')) return sided('ll_phalanges', side)
    }
    if (system === 'muscle') {
      if (name.includes('gluteus maximus')) return sided('ll_gluteus_maximus', side)
      if (name.includes('rectus femoris') || name.includes('vastus') || name.includes('quadriceps')) {
        return sided('ll_quadriceps', side)
      }
      if (name.includes('gastrocnemius')) return sided('ll_gastrocnemius', side)
    }
    if (system === 'vessel' && name.includes('femoral artery') && !name.includes('circumflex') && !name.includes('deep')) {
      return sided('ll_femoral_artery', side)
    }
    if (system === 'nerve' && name.startsWith('sciatic nerve')) return sided('ll_sciatic_nerve', side)
    return null
  }

  if (region === 'heart') {
    if (name.includes('pericardium')) return 'hv_pericardium'
    if (name.includes('right atrium')) return 'hv_right_atrium'
    if (name.includes('left atrium')) return 'hv_left_atrium'
    if (name.includes('right ventricle') || name.includes('papillary muscle of right')) return 'hv_right_ventricle'
    if (name.includes('left ventricle') || name.includes('papillary muscle of left')) return 'hv_left_ventricle'
    if (name.includes('aorta')) return 'hv_aorta'
    if (name.includes('pulmonary trunk')) return 'hv_pulmonary_trunk'
    if (name.includes('superior vena cava')) return 'hv_svc'
    if (name.includes('inferior vena cava')) return 'hv_ivc'
    if (name.includes('coronary') || name.includes('circumflex') || name.includes('interventricular')) return 'hv_coronary'
    if (name.includes('valve') || name.includes('leaflet') || name.includes('cusp')) return null
    if (name.includes('wall of heart')) return 'hv_left_ventricle'
    return null
  }

  if (region === 'neuro') {
    if (name.includes('dura')) return 'nv_dura'
    if (name.includes('spinal cord')) return 'nv_spinal_cord'
    if (name.includes('cerebell')) return 'nv_cerebellum'
    if (name.includes('pons') || name.includes('midbrain') || name.includes('medulla')) return 'nv_brainstem'
    if (name.includes('corpus callosum')) return 'nv_corpus_callosum'
    if (name.includes('optic nerve')) {
      if (side === 'left') return 'nv_optic_nerve_left'
      if (side === 'right') return 'nv_optic_nerve_right'
      return null
    }
    if (
      name.includes('gyrus') ||
      name.includes('lobule') ||
      name.includes('lobe') ||
      name.includes('insula') ||
      name.includes('white matter') ||
      name.includes('thalamus') ||
      name.includes('hypothalamus')
    ) {
      return 'nv_cerebrum'
    }
    return null
  }

  if (region === 'full') {
    if (name.startsWith('skin of the head')) return 'skin_head'
    if (name.startsWith('skin of the torso')) return 'skin_torso'
    if (name.startsWith('skin of the') && name.includes('arm')) return sided('skin_arm', side)
    if (name.startsWith('skin of the') && name.includes('leg')) return sided('skin_leg', side)
    if (name.includes('thymus')) return 'lymph_thymus'
    if (name.includes('tonsil')) return 'lymph_tonsils'
    if (/occipital node|mastoid node|parotid|auricular|nasolabial|bucinator|mandibular node|submental|submandibular/.test(name)) {
      return 'lymph_head'
    }
    if (/cervical|jugular|supraclavicular|retropharyngeal|pretracheal|thyroid node/.test(name)) return 'lymph_neck'
    if (/axillary|brachial node|infraclavicular|interpectoral|cubital|supratrochlear/.test(name)) return 'lymph_upper_limb'
    if (/inguinal|popliteal|tibial node|fibular node/.test(name)) return 'lymph_lower_limb'
    if (/iliac|sacral node|obturator|gluteal node|vesical|pararectal|lacunar/.test(name)) return 'lymph_pelvis'
    if (/aortic|caval|lumbar node|coeliac|gastric node|omental|pancrea|pyloric|cystic node|mesenteric|colic node|caecal|appendicular|ileocolic|sigmoid node|epigastric|splenic node/.test(name)) {
      return 'lymph_abdomen'
    }
    if (/tracheobronchial|parasternal|intercostal node|diaphragmatic node|pericardial node|intrapulmonary|oesophageal|esophageal|prevertebral|brachiocephalic|azygos|ligamentum arteriosum|paratracheal/.test(name)) {
      return 'lymph_thorax'
    }
    if (name.includes('deltoid')) return sided('deltoid', side)
    if (name.includes('pectoralis major')) return 'pectoralis_major'
    if (name.includes('biceps')) return sided('biceps', side)
    if (name.includes('rectus abdominal') || name.includes('rectus abdominis')) return 'rectus_abdominis'
    if (name.includes('vastus') || name.includes('rectus femoris') || name.includes('quadriceps')) {
      return sided('quadriceps', side)
    }
    if (name.includes('gastrocnemius')) return sided('gastrocnemius', side)
    if (name.includes('right lung')) return 'lung_right'
    if (name.includes('left lung')) return 'lung_left'
    if (name.includes('liver')) return 'liver'
    if (name.includes('stomach')) return 'stomach'
    if (name.includes('left kidney')) return 'kidney_left'
    if (name.includes('right kidney')) return 'kidney_right'
    if (name.includes('heart')) return 'heart'
    if (name.includes('sternocleidomastoid')) return sided('scm', side)
    if (name.includes('platysma')) return sided('platysma', side)
    if (name.includes('temporalis')) return sided('temporalis', side)
    if (name.includes('masseter')) return sided('masseter', side)
    if (name.includes('digastric')) return sided('digastric', side)
    if (name.includes('sternohyoid') || name.includes('omohyoid') || name.includes('sternothyroid') || name.includes('thyrohyoid')) {
      return sided('infrahyoid', side)
    }
    if (name.includes('mylohyoid') || name.includes('geniohyoid') || name.includes('stylohyoid')) {
      return sided('suprahyoid', side)
    }
    if (name.includes('semispinalis capitis')) return sided('semispinalis_capitis', side)
    if (name.includes('eyeball')) return sided('eye', side)
    if (/\bear\b/.test(name)) return sided('ear', side)
    if (name.includes('hyoid')) return 'hyoid'
    if (name.includes('thyroid cartilage')) return 'thyroid_cartilage'
    if (name.includes('pericardium')) return 'pericardium'
    if (name.includes('visceral pleura')) return sided('pleura_visceral', side)
    if (name.includes('parietal pleura')) return sided('pleura_parietal', side)
    if (name.includes('spinal cord')) return 'spinal_cord'
    if (name.includes('trachea')) return 'trachea'
    if (name.includes('esophagus') || name.includes('oesophagus')) return 'esophagus'
    if (name.includes('spleen')) return 'spleen'
    if (name.includes('gallbladder')) return 'gallbladder'
    if (name.includes('pancreas')) return 'pancreas'
    if (name.includes('large intestine')) return 'large_intestine'
    if (name.includes('uterine tube')) return sided('uterine_tube', side)
    if (name.includes('ovary')) return sided('ovary', side)
    if (name.includes('uterus')) return 'uterus'
    if (name.includes('vagina')) return 'vagina'
    if (name.includes('bladder')) return 'bladder'
    if (name.includes('prostate')) return 'prostate'
    if (name.includes('epididymis')) return sided('epididymis', side)
    if (name.includes('seminal vesicle')) return sided('seminal_vesicle', side)
    if (name.includes('testis')) return sided('testis', side)
    if (name.includes('intestine')) return 'small_intestine'
    return null
  }

  if (region === 'skull') {
    if (name.includes('temporalis')) return sided('sk_temporalis', side)
    if (name.includes('sternocleidomastoid')) return sided('sk_scm', side)
    if (name.includes('platysma')) return sided('sk_platysma', side)
    if (name.includes('masseter')) return sided('sk_masseter', side)
    if (name.includes('digastric')) return sided('sk_digastric', side)
    if (name.includes('sternohyoid') || name.includes('omohyoid') || name.includes('sternothyroid') || name.includes('thyrohyoid')) {
      return sided('sk_infrahyoid', side)
    }
    if (name.includes('mylohyoid') || name.includes('geniohyoid') || name.includes('stylohyoid')) {
      return sided('sk_suprahyoid', side)
    }
    if (name.includes('semispinalis capitis')) return sided('sk_semispinalis_capitis', side)
    if (name.includes('eyeball')) return sided('sk_eye', side)
    if (/\bear\b/.test(name)) return sided('sk_ear', side)
    if (name.includes('hyoid bone')) return 'sk_hyoid'
    if (name.includes('thyroid cartilage')) return 'sk_thyroid_cartilage'
  }

  if (system !== 'bone') return null
  if (name.startsWith('frontal')) return 'sk_frontal'
  if (name.startsWith('parietal')) return sided('sk_parietal', side)
  if (name.startsWith('temporal')) return sided('sk_temporal', side)
  if (name.startsWith('occipital')) return 'sk_occipital'
  if (name.startsWith('sphenoid')) return 'sk_sphenoid'
  if (name.startsWith('nasal bone')) return 'sk_nasal'
  if (name.startsWith('zygomatic')) return sided('sk_zygomatic', side)
  if (name.startsWith('maxilla')) return 'sk_maxilla'
  if (name.startsWith('mandible') || name.startsWith('lower ')) return 'sk_mandible'
  return null
}
