import type { PackId } from './packs.ts'

export type ClinicalCase = {
  id: string
  pack: PackId
  title: string
  vignette: string
  structureIds: string[]
}

export const cases: ClinicalCase[] = [
  {
    id: 'wrist-drop',
    pack: 'upper-limb',
    title: 'Wrist drop',
    vignette:
      'A patient wakes after sleeping with an arm draped over a chair and cannot extend the wrist. Think of the radial nerve where it lies against the humerus, and the forearm bones it continues toward.',
    structureIds: ['humerus_right', 'radius_right'],
  },
  {
    id: 'surgical-neck',
    pack: 'upper-limb',
    title: 'Cannot abduct the shoulder',
    vignette:
      'After a fall onto the shoulder, the patient cannot abduct the arm and has a patch of numbness over the deltoid. The surgical neck of the humerus and the deltoid are the structures to inspect.',
    structureIds: ['humerus_left', 'deltoid_left'],
  },
  {
    id: 'clavicle-fracture',
    pack: 'upper-limb',
    title: 'Broken collarbone',
    vignette:
      'A cyclist lands on the point of the shoulder. The clavicle is tender and the shoulder hangs medially. The clavicle is the strut between sternum and shoulder.',
    structureIds: ['clavicle_left', 'humerus_left'],
  },
  {
    id: 'myocardial-infarction',
    pack: 'heart',
    title: 'Crushing chest pain',
    vignette:
      'A 58-year-old has crushing central chest pain radiating to the left arm, with sweating. The heart, slightly left of the midline, is the organ to explain. The left lung sits beside it.',
    structureIds: ['heart', 'lung_left'],
  },
  {
    id: 'pneumothorax',
    pack: 'heart',
    title: 'Sudden breathlessness',
    vignette:
      'A tall thin student has sudden one-sided chest pain and breathlessness after a cough. Air in the pleural space collapses a lung inside the rib cage.',
    structureIds: ['lung_right', 'ribcage'],
  },
  {
    id: 'epidural',
    pack: 'skull',
    title: 'Lucid interval',
    vignette:
      'After a blow to the temple the patient is briefly unconscious, wakes, then deteriorates. Blood outside the dura compresses the brain inside the skull.',
    structureIds: ['skull', 'brain'],
  },
  {
    id: 'mandible-fracture',
    pack: 'skull',
    title: 'Jaw will not close evenly',
    vignette:
      'A punch to the chin leaves the bite uneven and the lower jaw tender. The mandible meets the skull at the temporomandibular joints.',
    structureIds: ['mandible', 'skull'],
  },
  {
    id: 'stroke',
    pack: 'neuro',
    title: 'Sudden one-sided weakness',
    vignette:
      'Speech becomes slurred and the arm drifts over minutes. This vignette points at the brain rather than a peripheral nerve in the limb.',
    structureIds: ['brain', 'skull'],
  },
  {
    id: 'cord-compression',
    pack: 'neuro',
    title: 'Neck injury, weak limbs',
    vignette:
      'After a diving accident the patient cannot move the limbs and breathing feels shallow. The cervical spine transmits the cord from the brainstem.',
    structureIds: ['cervical_spine', 'brain'],
  },
  {
    id: 'foot-drop',
    pack: 'full',
    title: 'Foot drop',
    vignette:
      'A fibular neck fracture is followed by an inability to dorsiflex the foot. The fibula is the lateral bone of the leg; the common fibular nerve winds around its neck.',
    structureIds: ['fibula_right', 'tibia_right'],
  },
  {
    id: 'liver-laceration',
    pack: 'full',
    title: 'Right upper quadrant trauma',
    vignette:
      'A driver hits the steering wheel and has right upper abdominal pain with a falling blood pressure. The liver occupies that quadrant under the diaphragm.',
    structureIds: ['liver', 'ribcage'],
  },
]
