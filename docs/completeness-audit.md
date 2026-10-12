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
- [x] Hyoid and thyroid cartilage — real 95% meshes, catalogued. The rest of the laryngeal cartilages are not separate meshes
- [ ] Individual ribs and vertebrae are one catalog id each (`ribcage`, `cervical_spine`, `pelvis`)

### Muscle

- [x] Deltoid, pectoralis major, biceps, rectus abdominis, quadriceps, gastrocnemius — real and catalogued
- [ ] Mesh only: rotator cuff, teres, intercostals, serratus, abdominal obliques, transversus, iliacus, erector spinae, trapezius, rhomboids, splenius — hover and explode, not search or quiz
- [x] Head and neck muscles — real 95% meshes, catalogued: sternocleidomastoid, temporalis, masseter, platysma, digastric, suprahyoid, infrahyoid, semispinalis capitis. The “Turning the face” case uses sternocleidomastoid
- [x] Skin — BodyParts3D `FMA7163` on the Skin layer, one surface cut into head, torso, arms, and legs. Inward sheets in that file are dropped. Schematic skin is hidden while this mesh is loaded
- [ ] Fascia — still schematic on the Fascia peel. No real fascia sheet aligned to this body

### Vessels and nerves

- [ ] None on Full body. Limb vessel and nerve groups are not loaded here
- [x] Lymph nodes, thymus, and palatine tonsils — Z-Anatomy `LymphoidOrgans100.fbx` (CC BY-SA 4.0), on the Lymph layer. The file has no lymphatic vessels, so vessels are not shown. The spleen in that file is skipped because the full-body spleen is already loaded

### Organs

- [x] Lungs, heart wall, liver, stomach, kidneys — real and catalogued
- [x] Spleen — real (`FMA7196` from the 95% archive), catalogued, quiz, and the “Under the left ribs” case
- [x] Gallbladder, pancreas, large intestine — real meshes, now catalogued
- [x] Trachea and esophagus — real meshes, catalogued, and the “tube in front of the food pipe” case
- [x] Pelvic organs — real meshes from the 95% archive: bladder, prostate, testes, epididymides, seminal vesicles. Catalogued, with the “Below the bladder” case. A Male/Female control on Full body hides the male organs
- [x] Female reproductive organs — uterus, ovaries, uterine tubes, and vagina from the Human Reference Atlas united female v1.5 set (CC BY 4.0). Registered to this pelvis from the shared hip bones, sacrum, and coccyx. The Female control also swaps in that model's bladder so it sits in front of the uterus
- [x] Eyeballs and external ears — real 95% meshes, split into left and right, catalogued. The labyrinth is not loaded. Z-Anatomy's inner ear is CC BY-NC-SA. BodyParts3D has no cochlea or ossicles. OpenEar is CC BY 4.0, but each specimen is a 4–14 GB temporal bone in its own frame, with no landmark shared with this pinna, so it is not placed. Eyelids are not in the 95% zip
- [x] Spinal cord — derived approximation (`FMA7647`) along the canal, with cervical and lumbar enlargements and a conus. The Open3Dmodel thoracic segment registers to T6–T8 (scale 0.125) and guides that part of the tube. Catalogued and quiz-on. It is labelled as an approximation because neither archive has a cord surface

## Upper limb

Open3Dmodel upper limb, right side mirrored, Crisp/Fast LOD. The file is detailed. The catalog is a short teaching list.

### Bone

- [x] Clavicle, scapula, humerus, radius, ulna — real and catalogued
- [x] Carpus, metacarpals, and phalanges — real meshes, now catalogued on this pack, with the “wrist after a fall” case. The full-body fall case still focuses the radius, because the hand bones are not loaded on Full body
- [ ] Mesh only: pectoral-girdle and thorax bones that duplicate the full skeleton (dropped only on Full body)

### Muscle

- [x] Deltoid, biceps, triceps — catalogued
- [ ] Mesh only: brachialis, coracobrachialis, forearm flexors and extensors (26), hand intrinsics (28), pectoral girdle muscles (24, not loaded on Full body)

### Vessels and nerves

- [x] Brachial artery, median nerve — catalogued
- [ ] Mesh only: other arm, forearm, and hand arteries and veins, radial and ulnar nerves, and the brachial plexus branches in this file
- [ ] Lymph nodes are on Full body, not loaded again on this pack

### Other

- [ ] Skin and fascia — schematic. The GLB’s fascia, capsules, and bursae are classified as fascia or bone and are present as meshes
- [ ] Head and neck group in this file is arteries, bones, cartilages, and nerves only. No head muscles

## Lower limb

Open3Dmodel lower limb, mirrored, Crisp/Fast LOD. Hip to ankle in the pack blurb. The mesh includes the foot.

### Bone

- [x] Hip, femur, patella, tibia, fibula — catalogued
- [x] Tarsus, metatarsals, and toe phalanges — real meshes, catalogued, with the “bone that meets the ground” case

### Muscle

- [x] Gluteus maximus, quadriceps (rectus femoris and vasti), gastrocnemius — catalogued
- [ ] Mesh only: the other muscles in the Muscles group (71), including gluteus medius and minimus, soleus, and tibialis

### Vessels and nerves

- [x] Femoral artery (not the deep or circumflex trunks), sciatic nerve — catalogued
- [ ] Mesh only: the rest of the arterial, venous, and nerve trees (46 / 42 / 67 meshes)
- [ ] Lymph nodes are on Full body, not loaded again on this pack

### Other

- [ ] Skin and fascia — schematic, plus real fascia meshes in the file that are not catalogued

## Skull

Open3Dmodel coloured skull, Crisp/Fast LOD. Bone only.

- [x] Frontal, parietals, temporals, occipital, sphenoid, nasal, zygomatics, maxilla, mandible — catalogued
- [ ] Mesh only: ethmoid, vomer, inferior nasal concha, lacrimal, palatine, teeth
- [x] Temporalis, masseter, sternocleidomastoid, platysma, digastric, suprahyoid, infrahyoid, and semispinalis capitis — real 95% meshes on this pack, aligned to the coloured skull
- [ ] Scalp skin and epicranial fascia — schematic
- [x] Eyeballs and external ears — real 95% meshes on this pack, in the orbits and beside the temporal bones. Eyelids are missing. The labyrinth is not loaded: Z-Anatomy's is CC BY-NC-SA, and OpenEar's CC BY temporal bones cannot be registered to this pinna
- [x] Hyoid and thyroid cartilage — real 95% meshes below the mandible

## Heart

BodyParts3D 99% heart. Same file for Crisp and Fast.

- [x] Chambers, aorta, pulmonary trunk, venae cavae, coronary trunks — catalogued
- [ ] Mesh only: valve leaflets and cusps (mapping returns no catalog id on purpose so they are not a second “chamber”)
- [ ] Mesh only: coronary sinus and posterior vein of the left ventricle
- [x] Pericardium — derived hull of the heart wall, on the Fascia layer, labelled derived
- [ ] Not the whole cardiac venous tree or every small coronary branch
- [ ] Compare “thick left ventricle” retints the real chamber. Compare “enlarged heart” on Full body retints the schematic heart because a diseased schematic is not concealed

## Neuro

BodyParts3D 99% brain. Same file for Crisp and Fast.

- [x] Cerebrum (gyri, lobes, insula, white matter, thalamus, hypothalamus), cerebellum, brainstem, corpus callosum, optic nerves — catalogued. Ventricles are real meshes grouped under the brain and have hover names
- [x] Spinal cord — a short derived continuation below the medulla, labelled as an approximation, catalogued, quiz-on, and related on “Sudden weakness and the cerebrum”. The full canal cord is on Full body
- [x] Dura — derived hull of the cerebrum, cerebellum, and brainstem, on the Fascia layer. Falx and tentorium are not separate meshes
- [ ] Scalp — schematic skin
- [ ] Ventricles are not their own catalog ids
- [ ] No cranial nerves other than the optic nerves

## Thorax, abdomen, pelvis

These are Full body regions, not packs.

### Thorax

- [x] Sternum, rib cage, heart, both lungs, trachea, esophagus — real and catalogued
- [ ] Intercostal and thoracic wall muscles — mesh only
- [x] Pleura and pericardium — derived shells on the Fascia layer. Visceral pleura is offset from each lung. Parietal pleura and the pericardium are hulls of those organs. They are labelled derived
- [ ] Thoracic vessels and nerves — not loaded on Full body

### Abdomen

- [x] Liver, stomach, kidneys, spleen, gallbladder, pancreas, small intestine, large intestine, rectus abdominis — real and catalogued
- [ ] Abdominal wall muscles other than rectus — mesh only
- [ ] No peritoneum sheet

### Pelvis

- [x] Bony pelvis — real, one catalog id covering hip bones, sacrum, coccyx, and lumbar vertebrae
- [x] Bladder, prostate, testes, epididymides, seminal vesicles — real 95% meshes, catalogued
- [x] Uterus, ovaries, uterine tubes, and vagina — real Human Reference Atlas meshes, shown by the Female control. The male bladder is replaced by the female bladder in that mode
- [ ] Whole penis and scrotum — blocked (`FMA9707`, `FMA18252` have no 95% mesh)
- [ ] Rectum is only the large-intestine mesh, not a separate structure

## Features

- [x] Labels — hover uses the mesh name, plus an FMA id when `public/models/hd/fma.json` matches. Unmapped meshes still show a readable name
- [x] Search — filters the current pack catalog, not every mesh name. Mesh-only parts above are invisible to search
- [x] Explode — real meshes move by FMA and side, or by part id, from the body centre on skeleton-fit models
- [x] Dissection layers — All, Skin, Fascia, Muscle, Bone, and Lymph on Full body. Muscle and Bone also show organs, vessels, and nerves. All hides skin and fascia and shows lymph. The Lymph layer shows only lymph
- [x] Quiz / SRS — built from structures with `quiz: true`. A question can only target a catalog id. Counts today: full 15, upper limb 10, lower limb 9, skull 9, heart 8, neuro 7
- [ ] Cases that point at a thin or absent mesh:
  - [x] `hemisphere` (Neuro) highlights the cerebrum and also the brainstem, corpus callosum, and the cord approximation
  - [ ] `outstretched-hand` (Full) focuses the radius and never the carpus, which is not on this pack
  - [ ] `vault-blow` (Skull) related `sk_temporalis_left` — schematic muscle
- [x] Other cases (`surgical-neck`, `retrosternal`, `pleural-space`, `thumb-numbness`, `leaving-the-ventricle`) target meshes that exist
- [x] Compare — seven schematic scale and tint overlays. They keep the schematic solid visible for the diseased structure, so a capsule can sit beside the real mesh
- [x] Socratic — panel calls `/api/socratic` for the selected catalog structure. It does not know mesh-only parts
- [x] Gestures — mouse orbit, click, peel, and explode stay in the app. Hand tracking adds a One Euro filter, hysteresis, hand-size normalisation, joint-angle poses, two-hand zoom and twist, and the extra signs in the **?** legend. A chip names each recognised action. Per-gesture toggles and a sensitivity slider persist in this browser. This environment has no camera, so recognition is covered by simulated landmark tests in `src/lib/gestures.test.ts` and `src/lib/oneEuro.test.ts`, and the status line stays on the no-camera message

## Sources still unused

Checked against Open3Dmodel (anatomytool.org / caskanatomy.info), BodyParts3D 4.0 99% (ISA and PART-OF), and BodyParts3D 3.0 95% (`BodyParts3D_3.0_obj_95.zip`, 935 meshes). Non-commercial files are skipped (Z-Anatomy inner ear CC BY-NC-SA, Z-Anatomy kidney CC BY-NC, UBC muscle textures CC BY-NC-SA).

| Gap | Commercial mesh | Notes |
| --- | --- | --- |
| Spleen | BodyParts3D 95% `FMA7196` | Same frame as the torso organs. 99% has none |
| Bladder, prostate, testes, epididymides, seminal vesicles | 95% ids listed above | Male model |
| Eyeball, external ear | 95% `FMA12513`, `FMA52780` | Labyrinth not placed. OpenEar is CC BY 4.0 but unregistered to this ear. Dundee/Z-Anatomy inner ear is CC BY-NC-SA |
| Head and neck muscles, hyoid, thyroid cartilage | 95% ids listed above | Also loaded on the Skull pack, using the coloured skull's fit |
| Hand and foot | Already inside the limb GLBs | Needs catalog ids, not new files |
| Spinal cord | Open3Dmodel `spinal-cord.glb` guides the thorax; the rest is derived | T6–T8 match the overview skeleton at scale 0.125. The segment is only ~12 cm, so the canal tube is labelled an approximation |
| Lymph nodes, thymus, tonsils | Z-Anatomy `LymphoidOrgans100.fbx`, CC BY-SA 4.0 | Centimetre BodyParts3D frame, divided by 100. No vessel meshes in the file |
| Uterus, ovaries, uterine tubes, vagina | Human Reference Atlas united female v1.5, CC BY 4.0 | Registered to the overview pelvis. Whole penis and scrotum are still absent |
| Real skin | BodyParts3D 95% `FMA7163` | Placed with the organ transform. Outer shell only, cut into the six Skin-layer parts. Limb and skull packs stay schematic |
| Dura, pericardium, pleura | derived from the heart, lung, and brain meshes | Hulls and a lung offset. Labelled derived. Not scanned membranes |

## Fill order

One pull request per section, after this audit:

1. Abdomen — done. Spleen, plus catalog ids for gallbladder, pancreas, and large intestine
2. Thorax — done. Catalog ids for trachea and esophagus
3. Pelvis — done. Bladder, prostate, testes, epididymides, seminal vesicles
4. Head and neck — done. Muscles, hyoid, thyroid cartilage
5. Eyes and ears — done. Eyeballs and external ears. Inner ear skipped: no commercial-OK labyrinth shares this ear's frame
6. Hand — done. Carpus, metacarpals, and phalanges on the Upper limb pack
7. Foot — done. Tarsus, metatarsals, and phalanges on the Lower limb pack
8. Spinal cord — done. Canal approximation, thoracic centerline from the registered Open3Dmodel segment. Case and quiz target it again
9. Female pelvis — done. Uterus, ovaries, uterine tubes, and vagina, with a Male/Female control
10. Lymph — done. Nodes, thymus, and tonsils on a Lymph layer. Vessels were not in the licensable file
11. Skin — done. BodyParts3D `FMA7163` on the Full body Skin layer. Limb, skull, and neuro packs keep the schematic skin
