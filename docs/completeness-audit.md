# Completeness audit

Checklist of every pack, layer, and study feature as of the full-body organ merge (`5e9fb5f`). Status is what a student can actually select.

- **Real** — reference mesh, FMA label, and a catalog id (search, quiz, cases, explode).
- **Mesh** — reference mesh is on screen, hover name and explode work, but it is not a catalog id, so search, quiz, and cases cannot target it.
- **Schematic** — smooth teaching solid. Hidden on All / Muscle / Bone when a real mesh of that system has loaded.
- **Missing** — named in the catalog or in a case, and no mesh is drawn.
- **Blocked** — no commercial-use mesh in Open3Dmodel, BodyParts3D 99%, or BodyParts3D 3.0 95%.

There is no separate thorax, abdomen, or pelvis pack. Those regions are layers of Full body. The pack bar stays as it is.

## Full body

Model: Open3Dmodel skeleton, Open3Dmodel torso and limb muscles, BodyParts3D 99% organs in the skeleton frame. Crisp/Fast switches muscle LODs. Organs use one file for both.

### Bone

- [x] Skull, mandible, cervical spine, clavicles, sternum, rib cage, humeri, radii, ulnae — real skeleton, catalogued
- [x] Pelvis, femurs, patellae, tibiae, fibulae — real skeleton, catalogued
- [ ] Scapulae, carpals, metacarpals, phalanges — real on the Upper limb pack only. Full body drops limb bone groups so they do not sit on top of the skeleton. The overview skeleton has no separate hand or foot bones
- [ ] Hyoid, thyroid cartilage, larynx — missing
- [ ] Individual ribs and vertebrae are one catalog id each (`ribcage`, `cervical_spine`, `pelvis`)

### Muscle

- [x] Deltoid, pectoralis major, biceps, rectus abdominis, quadriceps, gastrocnemius — real and catalogued
- [ ] Mesh only: rotator cuff, teres, intercostals, serratus, abdominal obliques, transversus, iliacus, erector spinae, trapezius, rhomboids, splenius — hover and explode, not search or quiz
- [ ] Head and neck muscles (sternocleidomastoid, masseter, temporalis, platysma, digastric, infrahyoid) — missing on this pack. BodyParts3D 3.0 95% has them (`FMA13408` / `FMA13409`, `FMA49007` / `FMA49008`, `FMA49001`–`FMA49005`, `FMA45739` / `FMA45740`, `FMA46304`–`FMA46307`, `FMA13346`–`FMA13353`)
- [ ] Schematic skin and fascia still exist and show on the Skin and Fascia peels. No real skin or fascia sheet

### Vessels and nerves

- [ ] None on Full body. Limb vessel and nerve groups are not loaded here
- [ ] Lymphatics — blocked. BodyParts3D lists `FMA74594` lymphoid system and the 95% zip has no mesh. Open3Dmodel has no lymphatic GLB

### Organs

- [x] Lungs, heart wall, liver, stomach, kidneys — real and catalogued
- [ ] Mesh only, no catalog id: gallbladder, pancreas, small intestine is catalogued, large intestine, trachea, esophagus
- [ ] **Spleen — missing.** Catalog id `spleen` exists and is quiz-off. The 99% archive has no spleen surface, so the schematic capsule is concealed and nothing replaces it. BodyParts3D 3.0 95% `FMA7196` is the same millimetre frame as the other organs
- [ ] **Pelvis — missing.** No bladder, prostate, testis, epididymis, or seminal vesicle. 95% has `FMA15900` bladder, `FMA9600` prostate, `FMA7211` / `FMA7212` testes, `FMA18256` / `FMA18257` epididymides, `FMA19387` / `FMA19388` seminal vesicles. Unsited testis `FMA7210` and whole penis `FMA9707` are not in the zip. Glans `FMA18247` and corpus cavernosum `FMA19618` exist but are not a complete external organ
- [ ] Female reproductive organs — blocked. This BodyParts3D body is male. No uterus or ovary mesh
- [ ] Eyes and ears — missing. 95% has eyeball `FMA12513` and ear `FMA52780`. Z-Anatomy inner ear is CC BY-NC-SA and is skipped
- [ ] **Spinal cord — missing** on this pack and on Neuro. 99% has only the central canal (`FJ1737`). 95% has `FMA78497` central canal and no cord surface (`FMA7647` absent). Open3Dmodel `spinal-cord.glb` (CC BY-SA 4.0) is a separate file and a separate frame

## Upper limb

Open3Dmodel upper limb, right side mirrored, Crisp/Fast LOD. The file is detailed. The catalog is a short teaching list.

### Bone

- [x] Clavicle, scapula, humerus, radius, ulna — real and catalogued
- [ ] Mesh only: scaphoid, lunate, triquetrum, pisiform, trapezium, trapezoid, capitate, hamate, five metacarpals, phalanges, sesamoids (28 bone meshes under Hand and wrist). Not in search, quiz, or the fall-on-outstretched-hand case
- [ ] Mesh only: pectoral-girdle and thorax bones that duplicate the full skeleton (dropped only on Full body)

### Muscle

- [x] Deltoid, biceps, triceps — catalogued
- [ ] Mesh only: brachialis, coracobrachialis, forearm flexors and extensors (26), hand intrinsics (28), pectoral girdle muscles (24, not loaded on Full body)

### Vessels and nerves

- [x] Brachial artery, median nerve — catalogued
- [ ] Mesh only: other arm, forearm, and hand arteries and veins, radial and ulnar nerves, and the brachial plexus branches in this file
- [ ] Lymphatics — blocked (same as full body)

### Other

- [ ] Skin and fascia — schematic. The GLB’s fascia, capsules, and bursae are classified as fascia or bone and are present as meshes
- [ ] Head and neck group in this file is arteries, bones, cartilages, and nerves only. No head muscles

## Lower limb

Open3Dmodel lower limb, mirrored, Crisp/Fast LOD. Hip to ankle in the pack blurb. The mesh includes the foot.

### Bone

- [x] Hip, femur, patella, tibia, fibula — catalogued
- [ ] Mesh only: calcaneus, talus, navicular, cuboid, cuneiforms, metatarsals, phalanges, sesamoids

### Muscle

- [x] Gluteus maximus, quadriceps (rectus femoris and vasti), gastrocnemius — catalogued
- [ ] Mesh only: the other muscles in the Muscles group (71), including gluteus medius and minimus, soleus, and tibialis

### Vessels and nerves

- [x] Femoral artery (not the deep or circumflex trunks), sciatic nerve — catalogued
- [ ] Mesh only: the rest of the arterial, venous, and nerve trees (46 / 42 / 67 meshes)
- [ ] Lymphatics — blocked

### Other

- [ ] Skin and fascia — schematic, plus real fascia meshes in the file that are not catalogued

## Skull

Open3Dmodel coloured skull, Crisp/Fast LOD. Bone only.

- [x] Frontal, parietals, temporals, occipital, sphenoid, nasal, zygomatics, maxilla, mandible — catalogued
- [ ] Mesh only: ethmoid, vomer, inferior nasal concha, lacrimal, palatine, teeth
- [ ] Temporalis — schematic muscle. The HD skull does not include muscle, so the capsule stays on the Muscle peel
- [ ] Scalp skin and epicranial fascia — schematic
- [ ] Eyes, eyelids, ears — missing. Inner ear from Z-Anatomy is non-commercial and is skipped
- [ ] No neck muscles on this pack

## Heart

BodyParts3D 99% heart. Same file for Crisp and Fast.

- [x] Chambers, aorta, pulmonary trunk, venae cavae, coronary trunks — catalogued
- [ ] Mesh only: valve leaflets and cusps (mapping returns no catalog id on purpose so they are not a second “chamber”)
- [ ] Mesh only: coronary sinus and posterior vein of the left ventricle
- [ ] Pericardium — schematic fascia. No pericardium mesh in the 99% include list
- [ ] Not the whole cardiac venous tree or every small coronary branch
- [ ] Compare “thick left ventricle” retints the real chamber. Compare “enlarged heart” on Full body retints the schematic heart because a diseased schematic is not concealed

## Neuro

BodyParts3D 99% brain. Same file for Crisp and Fast.

- [x] Cerebrum (gyri, lobes, insula, white matter, thalamus, hypothalamus), cerebellum, brainstem, corpus callosum, optic nerves — catalogued. Ventricles are real meshes grouped under the brain and have hover names
- [ ] **Spinal cord — missing.** Catalog id `nv_spinal_cord` is quiz-on. The case “Sudden weakness and the cerebrum” lists it as related. The capsule is concealed once the brain loads, so the case points at an empty id
- [ ] Dura — schematic fascia. 99% has no dura surface
- [ ] Scalp — schematic skin
- [ ] Ventricles are not their own catalog ids
- [ ] No cranial nerves other than the optic nerves

## Thorax, abdomen, pelvis

These are Full body regions, not packs.

### Thorax

- [x] Sternum, rib cage, heart, both lungs — real
- [ ] Trachea and esophagus — real meshes, no catalog id
- [ ] Intercostal and thoracic wall muscles — mesh only
- [ ] Pleura, pericardium — no surface mesh
- [ ] Thoracic vessels and nerves — not loaded on Full body

### Abdomen

- [x] Liver, stomach, kidneys, rectus abdominis — real and catalogued
- [ ] Small intestine — catalogued. Large intestine, gallbladder, pancreas — mesh only
- [ ] **Spleen — missing** (see Full body)
- [ ] Abdominal wall muscles other than rectus — mesh only
- [ ] No peritoneum sheet

### Pelvis

- [x] Bony pelvis — real, one catalog id covering hip bones, sacrum, coccyx, and lumbar vertebrae
- [ ] Bladder, prostate, testes, epididymides, seminal vesicles — missing, available in the 95% archive
- [ ] Uterus, ovary, vagina — blocked (male source model)
- [ ] Whole penis and scrotum — blocked (`FMA9707`, `FMA18252` have no 95% mesh)
- [ ] Rectum is only the large-intestine mesh, not a separate structure

## Features

- [x] Labels — hover uses the mesh name, plus an FMA id when `public/models/hd/fma.json` matches. Unmapped meshes still show a readable name
- [x] Search — filters the current pack catalog, not every mesh name. Mesh-only parts above are invisible to search
- [x] Explode — real meshes move by FMA and side, or by part id, from the body centre on skeleton-fit models
- [x] Dissection layers — All, Skin, Fascia, Muscle, Bone. Muscle and Bone also show organs, vessels, and nerves. All hides skin and fascia
- [x] Quiz / SRS — built from structures with `quiz: true`. A question can only target a catalog id. Counts today: full 15, upper limb 10, lower limb 9, skull 9, heart 8, neuro 7
- [ ] Cases that point at a thin or absent mesh:
  - [ ] `hemisphere` (Neuro) related `nv_spinal_cord` — no mesh
  - [ ] `outstretched-hand` (Full) focuses the radius and never the carpus, which is not on this pack
  - [ ] `vault-blow` (Skull) related `sk_temporalis_left` — schematic muscle
- [x] Other cases (`surgical-neck`, `retrosternal`, `pleural-space`, `thumb-numbness`, `leaving-the-ventricle`) target meshes that exist
- [x] Compare — seven schematic scale and tint overlays. They keep the schematic solid visible for the diseased structure, so a capsule can sit beside the real mesh
- [x] Socratic — panel calls `/api/socratic` for the selected catalog structure. It does not know mesh-only parts
- [x] Gestures — mouse orbit, click, peel, and explode are in the app. Hand tracking needs a camera. This environment has none, so the status line stays on the no-camera message

## Sources still unused

Checked against Open3Dmodel (anatomytool.org / caskanatomy.info), BodyParts3D 4.0 99% (ISA and PART-OF), and BodyParts3D 3.0 95% (`BodyParts3D_3.0_obj_95.zip`, 935 meshes). Non-commercial files are skipped (Z-Anatomy inner ear CC BY-NC-SA, Z-Anatomy kidney CC BY-NC, UBC muscle textures CC BY-NC-SA).

| Gap | Commercial mesh | Notes |
| --- | --- | --- |
| Spleen | BodyParts3D 95% `FMA7196` | Same frame as the torso organs. 99% has none |
| Bladder, prostate, testes, epididymides, seminal vesicles | 95% ids listed above | Male model |
| Eyeball, ear | 95% `FMA12513`, `FMA52780` | Inner ear stays out |
| Head and neck muscles, hyoid, thyroid cartilage | 95% ids listed above | Skull pack itself stays bone-only |
| Hand and foot | Already inside the limb GLBs | Needs catalog ids, not new files |
| Spinal cord | Open3Dmodel `spinal-cord.glb` | Different frame from the brain and the skeleton. 95% and 99% have no cord surface |
| Lymphatics | none found | |
| Uterus, ovary, whole penis, scrotum | none in this archive | |
| Real skin, dura, pericardium, pleura | none in the loaded archives | Schematic stays on Skin / Fascia |

## Fill order

One pull request per section, after this audit:

1. Abdomen — spleen, and catalog ids for gallbladder, pancreas, and large intestine
2. Thorax — catalog ids for trachea and esophagus
3. Pelvis — bladder, prostate, testes, epididymides, seminal vesicles
4. Head and neck — muscles, hyoid, thyroid cartilage
5. Eyes and ears
6. Hand — carpus, metacarpals, phalanges on the Upper limb pack
7. Foot — tarsus, metatarsals, phalanges on the Lower limb pack
8. Spinal cord — only if the Open3Dmodel cord can sit on the Neuro model without a guessed scale
