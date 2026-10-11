import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  ARTERY,
  BONE,
  FASCIA,
  LYMPH,
  MUSCLE,
  NERVE,
  SKIN,
  VEIN,
  add,
  boxPart,
  ellipsoid,
  lerp,
  mirror,
  pedestal,
  scale,
  segment,
  writeSchematic,
} from './glb-lib.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const readJson = (path) => JSON.parse(readFileSync(resolve(root, path), 'utf8'))

const SYSTEMS = new Set(['bone', 'muscle', 'organ', 'skin', 'fascia', 'vessel', 'nerve', 'lymph'])
const PACKS = new Set(['full', 'upper-limb', 'lower-limb', 'heart', 'skull', 'neuro'])

const catalogs = {
  full: readJson('src/data/catalog.json'),
  'upper-limb': readJson('src/data/upper-limb.json'),
  'lower-limb': readJson('src/data/lower-limb.json'),
  heart: readJson('src/data/heart-vessels.json'),
  skull: readJson('src/data/skull-pack.json'),
  neuro: readJson('src/data/neuro.json'),
}

function assertCatalog(name, catalog, parts) {
  const catalogIds = new Set(catalog.map((entry) => entry.id))
  const partIds = parts.map((part) => part.id).filter((id) => id !== 'pedestal')
  const missing = [...catalogIds].filter((id) => !partIds.includes(id))
  const extra = partIds.filter((id) => !catalogIds.has(id))
  if (missing.length || extra.length) {
    throw new Error(`${name} catalog/mesh mismatch. Missing: ${missing.join(', ') || 'none'}. Extra: ${extra.join(', ') || 'none'}.`)
  }
  for (const entry of catalog) {
    if (!SYSTEMS.has(entry.system)) throw new Error(`${name} ${entry.id} has unknown system ${entry.system}`)
    if (typeof entry.quiz !== 'boolean') throw new Error(`${name} ${entry.id} needs quiz true/false`)
    for (const neighbor of entry.neighbors) {
      if (!catalogIds.has(neighbor)) throw new Error(`${name} ${entry.id} neighbor missing: ${neighbor}`)
    }
    if (!Array.isArray(entry.explode) || entry.explode.length !== 3) throw new Error(`${name} ${entry.id} needs an explode vector`)
  }
}

const ORGAN = {
  brain: [0.86, 0.7, 0.73],
  heart: [0.72, 0.16, 0.22],
  lung_left: [0.9, 0.66, 0.7],
  lung_right: [0.86, 0.6, 0.66],
  liver: [0.56, 0.24, 0.2],
  stomach: [0.84, 0.55, 0.46],
  spleen: [0.55, 0.18, 0.32],
  kidney_left: [0.64, 0.3, 0.32],
  kidney_right: [0.6, 0.28, 0.3],
  small_intestine: [0.8, 0.48, 0.42],
  large_intestine: [0.72, 0.4, 0.36],
  gallbladder: [0.45, 0.55, 0.28],
  pancreas: [0.84, 0.72, 0.48],
  trachea: [0.9, 0.78, 0.74],
  esophagus: [0.78, 0.48, 0.42],
  eye_left: [0.93, 0.91, 0.86],
  eye_right: [0.93, 0.91, 0.86],
  ear_left: [0.86, 0.64, 0.56],
  ear_right: [0.86, 0.64, 0.56],
  bladder: [0.86, 0.72, 0.48],
  prostate: [0.62, 0.34, 0.32],
  testis_left: [0.9, 0.78, 0.7],
  testis_right: [0.88, 0.76, 0.68],
  epididymis_left: [0.78, 0.58, 0.48],
  epididymis_right: [0.76, 0.56, 0.46],
  seminal_vesicle_left: [0.86, 0.74, 0.42],
  seminal_vesicle_right: [0.84, 0.72, 0.4],
  uterus: [0.75, 0.42, 0.46],
  ovary_left: [0.86, 0.72, 0.52],
  ovary_right: [0.84, 0.7, 0.5],
  uterine_tube_left: [0.82, 0.58, 0.54],
  uterine_tube_right: [0.8, 0.56, 0.52],
  vagina: [0.7, 0.4, 0.46],
  spinal_cord: [0.84, 0.7, 0.66],
}

const right = {
  shoulder: [-0.22, 1.42, 0.02],
  elbow: [-0.29, 1.12, 0.07],
  wrist: [-0.33, 0.86, 0.09],
  hip: [-0.095, 0.9, 0],
  knee: [-0.105, 0.48, 0.03],
  ankle: [-0.1, 0.09, 0.02],
}
const left = Object.fromEntries(Object.entries(right).map(([key, value]) => [key, mirror(value)]))

function sideParts(side, sign) {
  const lateral = [sign * 0.022, 0, 0]
  const medial = [sign * -0.014, 0, 0.006]
  const shoulder = side.shoulder
  const elbow = side.elbow
  const wrist = side.wrist
  const hip = side.hip
  const knee = side.knee
  const ankle = side.ankle
  const prefix = sign < 0 ? 'right' : 'left'
  return [
    segment(`clavicle_${prefix}`, [sign * 0.03, 1.4, 0.06], add(shoulder, [0, 0.02, 0.01]), 0.014, BONE),
    segment(`humerus_${prefix}`, shoulder, elbow, 0.03, BONE),
    segment(`radius_${prefix}`, add(elbow, lateral), add(wrist, lateral), 0.014, BONE),
    segment(`ulna_${prefix}`, add(elbow, medial), add(wrist, scale(medial, 0.6)), 0.014, BONE),
    segment(`femur_${prefix}`, hip, knee, 0.034, BONE),
    segment(`tibia_${prefix}`, add(knee, [sign * 0.01, -0.02, 0.01]), add(ankle, [sign * 0.008, 0, 0.012]), 0.022, BONE),
    segment(`fibula_${prefix}`, add(knee, [sign * 0.03, -0.08, -0.012]), add(ankle, [sign * 0.028, 0.01, -0.008]), 0.011, BONE),
    ellipsoid(`patella_${prefix}`, add(knee, [0, 0.01, 0.05]), [0.028, 0.032, 0.018], BONE),
    ellipsoid(`deltoid_${prefix}`, add(shoulder, [sign * 0.012, 0.03, 0.02]), [0.058, 0.058, 0.05], MUSCLE),
    segment(`biceps_${prefix}`, add(lerp(shoulder, elbow, 0.22), [0, 0, 0.04]), add(lerp(shoulder, elbow, 0.78), [0, 0, 0.045]), 0.026, MUSCLE),
    segment(`quadriceps_${prefix}`, add(lerp(hip, knee, 0.12), [sign * 0.01, 0, 0.045]), add(lerp(hip, knee, 0.82), [0, 0, 0.05]), 0.04, MUSCLE),
    segment(`gastrocnemius_${prefix}`, add(lerp(knee, ankle, 0.12), [0, 0, -0.04]), add(lerp(knee, ankle, 0.72), [0, 0, -0.035]), 0.032, [0.7, 0.32, 0.36]),
    segment(`skin_arm_${prefix}`, shoulder, wrist, 0.058, SKIN, 0.82),
    segment(`fascia_arm_${prefix}`, shoulder, wrist, 0.046, FASCIA, 0.55),
    segment(`skin_leg_${prefix}`, hip, ankle, 0.072, SKIN, 0.82),
    segment(`fascia_leg_${prefix}`, hip, ankle, 0.058, FASCIA, 0.55),
  ]
}

function fullBodyParts() {
  return [
    ellipsoid('skull', [0, 1.65, 0], [0.112, 0.134, 0.12], BONE, 0.08),
    ellipsoid('brain', [0, 1.66, -0.01], [0.074, 0.068, 0.072], ORGAN.brain),
    segment('spinal_cord', [0, 1.55, -0.02], [0, 0.98, -0.01], 0.011, ORGAN.spinal_cord),
    ellipsoid('mandible', [0, 1.518, 0.055], [0.074, 0.03, 0.048], BONE),
    ellipsoid('temporalis_left', [0.09, 1.62, 0.01], [0.03, 0.04, 0.02], MUSCLE),
    ellipsoid('temporalis_right', [-0.09, 1.62, 0.01], [0.03, 0.04, 0.02], MUSCLE),
    ellipsoid('masseter_left', [0.07, 1.52, 0.05], [0.02, 0.03, 0.016], MUSCLE),
    ellipsoid('masseter_right', [-0.07, 1.52, 0.05], [0.02, 0.03, 0.016], MUSCLE),
    ellipsoid('scm_left', [0.05, 1.42, 0.04], [0.016, 0.08, 0.014], MUSCLE),
    ellipsoid('scm_right', [-0.05, 1.42, 0.04], [0.016, 0.08, 0.014], MUSCLE),
    ellipsoid('platysma_left', [0.06, 1.4, 0.07], [0.03, 0.06, 0.008], MUSCLE),
    ellipsoid('platysma_right', [-0.06, 1.4, 0.07], [0.03, 0.06, 0.008], MUSCLE),
    ellipsoid('digastric_left', [0.03, 1.5, 0.05], [0.012, 0.02, 0.01], MUSCLE),
    ellipsoid('digastric_right', [-0.03, 1.5, 0.05], [0.012, 0.02, 0.01], MUSCLE),
    ellipsoid('suprahyoid_left', [0.025, 1.5, 0.04], [0.016, 0.012, 0.01], MUSCLE),
    ellipsoid('suprahyoid_right', [-0.025, 1.5, 0.04], [0.016, 0.012, 0.01], MUSCLE),
    ellipsoid('infrahyoid_left', [0.02, 1.4, 0.06], [0.012, 0.04, 0.008], MUSCLE),
    ellipsoid('infrahyoid_right', [-0.02, 1.4, 0.06], [0.012, 0.04, 0.008], MUSCLE),
    ellipsoid('semispinalis_capitis_left', [0.03, 1.48, -0.04], [0.016, 0.06, 0.012], MUSCLE),
    ellipsoid('semispinalis_capitis_right', [-0.03, 1.48, -0.04], [0.016, 0.06, 0.012], MUSCLE),
    ellipsoid('eye_left', [0.04, 1.62, 0.08], [0.014, 0.014, 0.014], ORGAN.eye_left),
    ellipsoid('eye_right', [-0.04, 1.62, 0.08], [0.014, 0.014, 0.014], ORGAN.eye_right),
    ellipsoid('ear_left', [0.1, 1.58, 0], [0.012, 0.02, 0.008], ORGAN.ear_left),
    ellipsoid('ear_right', [-0.1, 1.58, 0], [0.012, 0.02, 0.008], ORGAN.ear_right),
    ellipsoid('hyoid', [0, 1.48, 0.05], [0.03, 0.008, 0.01], BONE),
    ellipsoid('thyroid_cartilage', [0, 1.42, 0.055], [0.022, 0.02, 0.016], BONE),
    segment('cervical_spine', [0, 1.5, -0.02], [0, 1.36, -0.012], 0.03, BONE),
    boxPart('sternum', [0, 1.27, 0.112], [0.042, 0.18, 0.022], BONE),
    ellipsoid('ribcage', [0, 1.22, 0.005], [0.18, 0.23, 0.13], BONE, 0.02),
    ellipsoid('pelvis', [0, 0.95, 0], [0.165, 0.105, 0.12], BONE, 0.55),
    ellipsoid('pectoralis_major', [0, 1.33, 0.125], [0.155, 0.05, 0.032], MUSCLE),
    ellipsoid('rectus_abdominis', [0, 1.08, 0.12], [0.062, 0.12, 0.026], MUSCLE),
    ellipsoid('trachea', [0, 1.42, 0.04], [0.016, 0.07, 0.016], ORGAN.trachea),
    ellipsoid('esophagus', [0, 1.28, -0.02], [0.014, 0.16, 0.014], ORGAN.esophagus),
    ellipsoid('heart', [0.03, 1.24, 0.075], [0.052, 0.064, 0.048], ORGAN.heart),
    ellipsoid('pericardium', [0.03, 1.24, 0.075], [0.07, 0.08, 0.06], FASCIA, null, 0.35),
    ellipsoid('pleura_visceral_left', [0.098, 1.285, 0.035], [0.068, 0.108, 0.056], FASCIA, null, 0.35),
    ellipsoid('pleura_visceral_right', [-0.09, 1.27, 0.03], [0.08, 0.12, 0.064], FASCIA, null, 0.35),
    ellipsoid('pleura_parietal_left', [0.098, 1.285, 0.035], [0.078, 0.12, 0.066], FASCIA, null, 0.22),
    ellipsoid('pleura_parietal_right', [-0.09, 1.27, 0.03], [0.09, 0.13, 0.074], FASCIA, null, 0.22),
    ellipsoid('lung_right', [-0.09, 1.27, 0.03], [0.072, 0.11, 0.058], ORGAN.lung_right),
    ellipsoid('lung_left', [0.098, 1.285, 0.035], [0.06, 0.098, 0.05], ORGAN.lung_left),
    ellipsoid('liver', [-0.055, 1.05, 0.055], [0.11, 0.068, 0.078], ORGAN.liver),
    ellipsoid('stomach', [0.06, 1.055, 0.07], [0.058, 0.072, 0.05], ORGAN.stomach),
    ellipsoid('spleen', [0.13, 1.12, -0.005], [0.03, 0.05, 0.028], ORGAN.spleen),
    ellipsoid('kidney_right', [-0.078, 1.02, -0.05], [0.03, 0.046, 0.022], ORGAN.kidney_right),
    ellipsoid('kidney_left', [0.082, 1.035, -0.045], [0.03, 0.048, 0.022], ORGAN.kidney_left),
    ellipsoid('small_intestine', [0.01, 0.9, 0.06], [0.095, 0.058, 0.062], ORGAN.small_intestine),
    ellipsoid('large_intestine', [0.01, 0.86, 0.04], [0.12, 0.07, 0.07], ORGAN.large_intestine),
    ellipsoid('gallbladder', [-0.04, 1.0, 0.09], [0.018, 0.028, 0.016], ORGAN.gallbladder),
    ellipsoid('pancreas', [0.02, 1.02, 0.02], [0.07, 0.018, 0.02], ORGAN.pancreas),
    ellipsoid('bladder', [0, 0.86, 0.07], [0.04, 0.035, 0.032], ORGAN.bladder),
    ellipsoid('prostate', [0, 0.82, 0.04], [0.02, 0.016, 0.016], ORGAN.prostate),
    ellipsoid('testis_left', [0.04, 0.74, 0.06], [0.016, 0.022, 0.014], ORGAN.testis_left),
    ellipsoid('testis_right', [-0.04, 0.74, 0.06], [0.016, 0.022, 0.014], ORGAN.testis_right),
    ellipsoid('epididymis_left', [0.048, 0.75, 0.045], [0.008, 0.016, 0.008], ORGAN.epididymis_left),
    ellipsoid('epididymis_right', [-0.048, 0.75, 0.045], [0.008, 0.016, 0.008], ORGAN.epididymis_right),
    ellipsoid('seminal_vesicle_left', [0.03, 0.84, 0.01], [0.016, 0.01, 0.012], ORGAN.seminal_vesicle_left),
    ellipsoid('seminal_vesicle_right', [-0.03, 0.84, 0.01], [0.016, 0.01, 0.012], ORGAN.seminal_vesicle_right),
    ellipsoid('uterus', [0, 0.876, 0.006], [0.02, 0.022, 0.027], ORGAN.uterus),
    ellipsoid('ovary_left', [0.05, 0.907, 0.014], [0.006, 0.011, 0.006], ORGAN.ovary_left),
    ellipsoid('ovary_right', [-0.057, 0.905, 0.016], [0.006, 0.011, 0.006], ORGAN.ovary_right),
    ellipsoid('uterine_tube_left', [0.038, 0.909, 0.017], [0.018, 0.02, 0.009], ORGAN.uterine_tube_left),
    ellipsoid('uterine_tube_right', [-0.044, 0.906, 0.015], [0.018, 0.02, 0.01], ORGAN.uterine_tube_right),
    ellipsoid('vagina', [0, 0.827, -0.005], [0.02, 0.027, 0.012], ORGAN.vagina),
    ellipsoid('lymph_thymus', [0.01, 1.34, 0.05], [0.03, 0.04, 0.02], LYMPH),
    ellipsoid('lymph_tonsils', [0, 1.55, 0.04], [0.03, 0.012, 0.012], LYMPH),
    ellipsoid('lymph_head', [0, 1.58, 0.02], [0.08, 0.04, 0.08], LYMPH),
    ellipsoid('lymph_neck', [0, 1.45, 0.02], [0.06, 0.08, 0.05], LYMPH),
    ellipsoid('lymph_upper_limb', [0.2, 1.2, 0], [0.04, 0.12, 0.04], LYMPH),
    ellipsoid('lymph_thorax', [0, 1.25, 0], [0.12, 0.16, 0.08], LYMPH),
    ellipsoid('lymph_abdomen', [0, 1.05, 0.02], [0.1, 0.12, 0.08], LYMPH),
    ellipsoid('lymph_pelvis', [0, 0.9, 0], [0.08, 0.06, 0.06], LYMPH),
    ellipsoid('lymph_lower_limb', [0.1, 0.7, 0], [0.04, 0.16, 0.04], LYMPH),
    ...sideParts(right, -1),
    ...sideParts(left, 1),
    ellipsoid('skin_head', [0, 1.64, 0.015], [0.138, 0.162, 0.148], SKIN, null, 0.8),
    ellipsoid('skin_torso', [0, 1.16, 0.04], [0.24, 0.4, 0.18], SKIN, null, 0.78),
    segment('fascia_neck', [0, 1.52, 0.02], [0, 1.34, 0.03], 0.055, FASCIA, 0.55),
    ellipsoid('fascia_torso', [0, 1.16, 0.035], [0.2, 0.34, 0.15], FASCIA, null, 0.5),
    pedestal(),
  ]
}

function limbSide(sign) {
  const prefix = sign < 0 ? 'right' : 'left'
  const shoulder = [sign * 0.38, 1.36, 0.02]
  const elbow = [sign * 0.55, 0.96, 0.05]
  const wrist = [sign * 0.68, 0.58, 0.07]
  const lateral = [sign * 0.03, 0, 0.01]
  const medial = [sign * -0.02, 0, 0]
  return [
    segment(`ul_clavicle_${prefix}`, [sign * 0.12, 1.42, 0.08], add(shoulder, [0, 0.03, 0.02]), 0.018, BONE),
    boxPart(`ul_scapula_${prefix}`, add(shoulder, [sign * -0.03, -0.03, -0.07]), [0.1, 0.14, 0.018], BONE),
    segment(`ul_humerus_${prefix}`, shoulder, elbow, 0.032, BONE),
    segment(`ul_radius_${prefix}`, add(elbow, lateral), add(wrist, lateral), 0.016, BONE),
    segment(`ul_ulna_${prefix}`, add(elbow, medial), add(wrist, scale(medial, 0.4)), 0.015, BONE),
    ellipsoid(`ul_carpus_${prefix}`, add(wrist, [sign * 0.02, -0.02, 0.02]), [0.03, 0.018, 0.016], BONE),
    ellipsoid(`ul_metacarpals_${prefix}`, add(wrist, [sign * 0.05, -0.05, 0.03]), [0.028, 0.04, 0.01], BONE),
    ellipsoid(`ul_phalanges_${prefix}`, add(wrist, [sign * 0.08, -0.08, 0.04]), [0.02, 0.035, 0.008], BONE),
    ellipsoid(`ul_deltoid_${prefix}`, add(shoulder, [sign * 0.02, 0.04, 0.03]), [0.075, 0.075, 0.065], MUSCLE),
    segment(`ul_biceps_${prefix}`, add(lerp(shoulder, elbow, 0.2), [0, 0, 0.05]), add(lerp(shoulder, elbow, 0.78), [0, 0, 0.055]), 0.028, MUSCLE),
    segment(`ul_triceps_${prefix}`, add(lerp(shoulder, elbow, 0.18), [0, 0, -0.045]), add(lerp(shoulder, elbow, 0.8), [0, 0, -0.04]), 0.026, [0.62, 0.28, 0.32]),
    segment(`ul_brachial_artery_${prefix}`, add(lerp(shoulder, elbow, 0.28), [sign * -0.02, 0, 0.035]), add(lerp(shoulder, elbow, 0.88), [sign * -0.015, 0, 0.035]), 0.01, ARTERY),
    segment(`ul_median_nerve_${prefix}`, add(lerp(shoulder, elbow, 0.32), [sign * 0.015, 0, 0.04]), add(lerp(shoulder, elbow, 0.92), [sign * 0.02, 0, 0.045]), 0.008, NERVE),
    segment(`ul_skin_${prefix}`, add(shoulder, [0, 0.02, 0]), wrist, 0.072, SKIN, 0.8),
    segment(`ul_fascia_${prefix}`, add(shoulder, [0, 0.01, 0]), add(wrist, [0, 0.05, 0]), 0.056, FASCIA, 0.52),
  ]
}

function lowerLimbSide(sign) {
  const prefix = sign < 0 ? 'right' : 'left'
  const hip = [sign * 0.16, 1.38, 0]
  const knee = [sign * 0.18, 0.78, 0.04]
  const ankle = [sign * 0.16, 0.18, 0.02]
  return [
    ellipsoid(`ll_hip_${prefix}`, add(hip, [0, 0.02, -0.02]), [0.09, 0.1, 0.07], BONE),
    segment(`ll_femur_${prefix}`, hip, knee, 0.036, BONE),
    ellipsoid(`ll_patella_${prefix}`, add(knee, [0, 0.02, 0.06]), [0.03, 0.034, 0.018], BONE),
    segment(`ll_tibia_${prefix}`, add(knee, [sign * 0.01, -0.02, 0.01]), add(ankle, [sign * 0.008, 0, 0.01]), 0.024, BONE),
    segment(`ll_fibula_${prefix}`, add(knee, [sign * 0.04, -0.08, -0.01]), add(ankle, [sign * 0.035, 0.02, -0.008]), 0.012, BONE),
    ellipsoid(`ll_tarsus_${prefix}`, add(ankle, [0, -0.04, 0.02]), [0.03, 0.02, 0.04], BONE),
    ellipsoid(`ll_metatarsals_${prefix}`, add(ankle, [sign * 0.01, -0.06, 0.06]), [0.02, 0.012, 0.04], BONE),
    ellipsoid(`ll_phalanges_${prefix}`, add(ankle, [sign * 0.01, -0.07, 0.1]), [0.016, 0.01, 0.02], BONE),
    ellipsoid(`ll_gluteus_maximus_${prefix}`, add(hip, [sign * 0.02, 0.02, -0.06]), [0.09, 0.1, 0.06], MUSCLE),
    segment(`ll_quadriceps_${prefix}`, add(lerp(hip, knee, 0.15), [sign * 0.01, 0, 0.05]), add(lerp(hip, knee, 0.82), [0, 0, 0.055]), 0.042, MUSCLE),
    segment(`ll_gastrocnemius_${prefix}`, add(lerp(knee, ankle, 0.12), [0, 0, -0.045]), add(lerp(knee, ankle, 0.72), [0, 0, -0.04]), 0.034, [0.7, 0.32, 0.36]),
    segment(`ll_femoral_artery_${prefix}`, add(lerp(hip, knee, 0.2), [sign * -0.02, 0, 0.02]), add(lerp(hip, knee, 0.85), [sign * -0.01, 0, 0.02]), 0.01, ARTERY),
    segment(`ll_sciatic_nerve_${prefix}`, add(lerp(hip, knee, 0.15), [0, 0, -0.03]), add(lerp(hip, knee, 0.9), [sign * 0.01, 0, -0.02]), 0.01, NERVE),
    segment(`ll_skin_${prefix}`, add(hip, [0, -0.02, 0]), ankle, 0.08, SKIN, 0.8),
    segment(`ll_fascia_${prefix}`, add(hip, [0, -0.02, 0]), add(ankle, [0, 0.08, 0]), 0.064, FASCIA, 0.52),
  ]
}

function heartParts() {
  return [
    ellipsoid('hv_right_atrium', [-0.09, 0.78, 0.04], [0.09, 0.075, 0.07], [0.58, 0.24, 0.32]),
    ellipsoid('hv_right_ventricle', [-0.03, 0.62, 0.07], [0.12, 0.12, 0.09], [0.66, 0.22, 0.28]),
    ellipsoid('hv_left_atrium', [0.09, 0.8, -0.02], [0.085, 0.072, 0.07], [0.74, 0.28, 0.32]),
    ellipsoid('hv_left_ventricle', [0.07, 0.58, 0.02], [0.11, 0.14, 0.095], [0.8, 0.16, 0.22]),
    segment('hv_aorta', [0.05, 0.7, 0.03], [0.02, 1.02, -0.02], 0.038, ARTERY),
    segment('hv_pulmonary_trunk', [-0.01, 0.7, 0.1], [-0.04, 0.98, 0.12], 0.032, [0.62, 0.32, 0.42]),
    segment('hv_svc', [-0.1, 1.02, 0.02], [-0.09, 0.8, 0.04], 0.028, VEIN),
    segment('hv_ivc', [-0.06, 0.42, 0.02], [-0.07, 0.7, 0.03], 0.026, VEIN),
    segment('hv_coronary', [-0.08, 0.7, 0.1], [0.12, 0.66, 0.06], 0.012, ARTERY),
    ellipsoid('hv_pericardium', [0.01, 0.72, 0.03], [0.28, 0.34, 0.24], FASCIA, null, 0.28),
    pedestal([0, 0.02, 0], 0.42),
  ]
}

function skullParts() {
  return [
    ellipsoid('sk_frontal', [0, 0.94, 0.08], [0.16, 0.11, 0.08], BONE),
    ellipsoid('sk_parietal_left', [0.1, 1.0, -0.01], [0.1, 0.09, 0.1], BONE),
    ellipsoid('sk_parietal_right', [-0.1, 1.0, -0.01], [0.1, 0.09, 0.1], BONE),
    ellipsoid('sk_temporal_left', [0.15, 0.8, 0.01], [0.07, 0.08, 0.08], BONE),
    ellipsoid('sk_temporal_right', [-0.15, 0.8, 0.01], [0.07, 0.08, 0.08], BONE),
    ellipsoid('sk_occipital', [0, 0.9, -0.12], [0.12, 0.1, 0.08], BONE),
    ellipsoid('sk_sphenoid', [0, 0.8, 0.02], [0.11, 0.045, 0.08], BONE),
    ellipsoid('sk_nasal', [0, 0.82, 0.16], [0.028, 0.04, 0.02], BONE),
    ellipsoid('sk_zygomatic_left', [0.1, 0.74, 0.12], [0.045, 0.035, 0.04], BONE),
    ellipsoid('sk_zygomatic_right', [-0.1, 0.74, 0.12], [0.045, 0.035, 0.04], BONE),
    ellipsoid('sk_maxilla', [0, 0.68, 0.09], [0.1, 0.055, 0.07], BONE),
    ellipsoid('sk_mandible', [0, 0.56, 0.07], [0.11, 0.04, 0.065], BONE),
    ellipsoid('sk_temporalis_left', [0.13, 0.88, 0.04], [0.055, 0.08, 0.035], MUSCLE),
    ellipsoid('sk_temporalis_right', [-0.13, 0.88, 0.04], [0.055, 0.08, 0.035], MUSCLE),
    ellipsoid('sk_eye_left', [0.07, 0.78, 0.14], [0.025, 0.025, 0.025], ORGAN.eye_left),
    ellipsoid('sk_eye_right', [-0.07, 0.78, 0.14], [0.025, 0.025, 0.025], ORGAN.eye_right),
    ellipsoid('sk_ear_left', [0.16, 0.78, 0], [0.02, 0.035, 0.012], ORGAN.ear_left),
    ellipsoid('sk_ear_right', [-0.16, 0.78, 0], [0.02, 0.035, 0.012], ORGAN.ear_right),
    ellipsoid('sk_scm_left', [0.08, 0.62, 0.04], [0.02, 0.1, 0.02], MUSCLE),
    ellipsoid('sk_scm_right', [-0.08, 0.62, 0.04], [0.02, 0.1, 0.02], MUSCLE),
    ellipsoid('sk_masseter_left', [0.09, 0.68, 0.08], [0.025, 0.04, 0.02], MUSCLE),
    ellipsoid('sk_masseter_right', [-0.09, 0.68, 0.08], [0.025, 0.04, 0.02], MUSCLE),
    ellipsoid('sk_platysma_left', [0.1, 0.58, 0.08], [0.03, 0.08, 0.01], MUSCLE),
    ellipsoid('sk_platysma_right', [-0.1, 0.58, 0.08], [0.03, 0.08, 0.01], MUSCLE),
    ellipsoid('sk_digastric_left', [0.04, 0.64, 0.06], [0.015, 0.03, 0.012], MUSCLE),
    ellipsoid('sk_digastric_right', [-0.04, 0.64, 0.06], [0.015, 0.03, 0.012], MUSCLE),
    ellipsoid('sk_suprahyoid_left', [0.03, 0.66, 0.07], [0.02, 0.015, 0.012], MUSCLE),
    ellipsoid('sk_suprahyoid_right', [-0.03, 0.66, 0.07], [0.02, 0.015, 0.012], MUSCLE),
    ellipsoid('sk_infrahyoid_left', [0.02, 0.56, 0.08], [0.015, 0.04, 0.01], MUSCLE),
    ellipsoid('sk_infrahyoid_right', [-0.02, 0.56, 0.08], [0.015, 0.04, 0.01], MUSCLE),
    ellipsoid('sk_semispinalis_capitis_left', [0.04, 0.7, -0.08], [0.02, 0.06, 0.015], MUSCLE),
    ellipsoid('sk_semispinalis_capitis_right', [-0.04, 0.7, -0.08], [0.02, 0.06, 0.015], MUSCLE),
    ellipsoid('sk_hyoid', [0, 0.6, 0.08], [0.04, 0.012, 0.015], BONE),
    ellipsoid('sk_thyroid_cartilage', [0, 0.54, 0.08], [0.03, 0.02, 0.016], BONE),
    ellipsoid('sk_scalp', [0, 0.9, 0.02], [0.22, 0.2, 0.2], SKIN, null, 0.72),
    ellipsoid('sk_epicranial_fascia', [0, 0.9, 0.02], [0.19, 0.17, 0.175], FASCIA, null, 0.45),
    pedestal([0, 0.02, 0], 0.36),
  ]
}

function neuroParts() {
  return [
    ellipsoid('nv_cerebrum', [0, 0.98, 0.02], [0.2, 0.12, 0.16], [0.86, 0.7, 0.73]),
    ellipsoid('nv_cerebellum', [0, 0.8, -0.12], [0.12, 0.07, 0.08], [0.8, 0.58, 0.62]),
    segment('nv_brainstem', [0, 0.86, -0.02], [0, 0.66, -0.01], 0.034, [0.75, 0.55, 0.58]),
    segment('nv_spinal_cord', [0, 0.66, 0], [0, 0.3, 0.02], 0.02, [0.92, 0.88, 0.74]),
    boxPart('nv_corpus_callosum', [0, 0.96, 0.02], [0.16, 0.028, 0.045], [0.95, 0.93, 0.86]),
    segment('nv_optic_nerve_left', [0.04, 0.92, 0.12], [0.16, 0.88, 0.22], 0.012, NERVE),
    segment('nv_optic_nerve_right', [-0.04, 0.92, 0.12], [-0.16, 0.88, 0.22], 0.012, NERVE),
    ellipsoid('nv_dura', [0, 0.92, 0], [0.26, 0.22, 0.24], [0.72, 0.76, 0.8], null, 0.3),
    ellipsoid('nv_scalp', [0, 0.94, 0.01], [0.3, 0.26, 0.28], SKIN, null, 0.7),
    pedestal([0, 0.02, 0], 0.4),
  ]
}

const models = {
  full: fullBodyParts(),
  'upper-limb': [...limbSide(-1), ...limbSide(1), pedestal([0, 0.02, 0], 0.72)],
  'lower-limb': [...lowerLimbSide(-1), ...lowerLimbSide(1), pedestal([0, 0.02, 0], 0.55)],
  heart: heartParts(),
  skull: skullParts(),
  neuro: neuroParts(),
}

const files = {
  full: 'public/models/schematic-anatomy.glb',
  'upper-limb': 'public/models/schematic-upper-limb.glb',
  'lower-limb': 'public/models/schematic-lower-limb.glb',
  heart: 'public/models/schematic-heart.glb',
  skull: 'public/models/schematic-skull.glb',
  neuro: 'public/models/schematic-neuro.glb',
}

for (const name of Object.keys(models)) {
  assertCatalog(name, catalogs[name], models[name])
  writeSchematic(models[name], resolve(root, files[name]), name)
}

const cases = readJson('src/data/cases.json')
const comparisons = readJson('src/data/comparisons.json')
for (const item of cases) {
  if (!PACKS.has(item.pack)) throw new Error(`Case ${item.id} has unknown pack ${item.pack}`)
  const byId = new Set(catalogs[item.pack].map((entry) => entry.id))
  if (!byId.has(item.focusId)) throw new Error(`Case ${item.id} focus missing: ${item.focusId}`)
  for (const id of item.relatedIds) {
    if (!byId.has(id)) throw new Error(`Case ${item.id} related missing: ${id}`)
  }
}
for (const item of comparisons) {
  if (!PACKS.has(item.pack)) throw new Error(`Comparison ${item.id} has unknown pack ${item.pack}`)
  const byId = new Set(catalogs[item.pack].map((entry) => entry.id))
  if (!byId.has(item.structureId)) throw new Error(`Comparison ${item.id} structure missing: ${item.structureId}`)
  if (!Array.isArray(item.offset) || item.offset.length !== 3) throw new Error(`Comparison ${item.id} needs an offset`)
}
console.log(`Checked ${cases.length} cases and ${comparisons.length} comparisons`)
