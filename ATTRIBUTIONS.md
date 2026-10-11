# Attributions

Anatomy Lab mixes original schematic teaching models with one licensed reference skeleton. Phase 1 only adds the skeleton mesh. Schematic pack models are unchanged.

## Skeleton mesh

| | |
| --- | --- |
| File | `public/models/skeleton.glb` (served at `/models/skeleton.glb`) |
| Manifest | `public/models/manifest.json` |
| System | bone (full skeleton, including costal cartilage) |
| License | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Author | Open3Dmodel project — Paul (O.P.) Gobée, George J.R. Maat, Eungyeol Lee, and the contributors listed on the project credit page |
| Source | [overview-skeleton-glb.zip](https://caskanatomy.info/open3dmodelfiles/overview-skeleton/overview-skeleton-glb.zip) (June 2025 release, file `overview-skeleton.glb`) |
| Project | [Open3Dmodel](https://anatomytool.org/open3dmodel) / [source files](https://anatomytool.org/open3dmodel-create) |
| Credits | [Open3Dmodel credit](https://anatomytool.org/open3dmodel-credit) |

The file in this repository is the upstream Draco-compressed GLB, renamed. SHA-256: `e83543abb5c8de013a4bdcbf2c0536ae1ce92980c7aa7951c6aa3ddea804d10f`.

### Upper limb and coloured skull

`public/models/hd/` holds two more Open3Dmodel GLBs, plus a meshoptimizer LOD of each. `npm run models:hd` downloads the upstream zips, joins mesh names to BodyParts3D FMA ids, and rewrites these files. See `public/models/hd/manifest.json` for checksums.

| File | Source |
| --- | --- |
| `upper-limb.glb` | [upper-limb-glb.zip](https://caskanatomy.info/open3dmodelfiles/upper-limb/upper-limb-glb.zip) (July 2025) |
| `skull.glb` | [overview-colored-skull-glb.zip](https://caskanatomy.info/open3dmodelfiles/overview-colored-skull/overview-colored-skull-glb.zip) (7 July 2025) |

Same CC BY-SA 4.0 terms as the skeleton. The app mirrors right-side meshes across X. That mirror is an adaptation; keep this attribution with any redistribution and license adaptations under CC BY-SA 4.0.

FMA ids in `public/models/hd/fma.json` come from the BodyParts3D concept table `isa_parts_list.txt`. Attribute that table as “BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International.” The project’s older pages also name CC BY-SA 2.1 Japan.

### Heart

`public/models/hd/heart.glb` is built from the BodyParts3D 99% OBJ archive (`isa_BP3D_4.0_obj_99.zip`) by `scripts/build-bp3d-region.mjs`. It includes the chamber walls and cavities, valve leaflets and cusps, the ascending aorta and arch, the pulmonary trunk, both venae cavae, and the coronary trunks. The source archive’s current readme states CC BY 4.0. ShareAlike still applies to this app’s other anatomy meshes, so keep the BodyParts3D credit with any copy. The OBJ zip itself is not committed.

### Brain

`public/models/hd/brain.glb` is built the same way for the Neuro pack. It includes the cerebral gyri (frontal, parietal, temporal, occipital, and insular), cerebellar hemispheres, midbrain, pons, medulla, corpus callosum, thalami, hypothalami, the lateral, third, and fourth ventricles, and both optic nerves. The 99% element set has no spinal-cord surface (only the central canal) and no dura. The 3.0 95% archive also has no cord surface. A short cord is appended below the medulla by `scripts/build-spinal-cord.mjs` and labelled as an approximation. Dura and the scalp stay on the schematic meshes for the Fascia and Skin layers. Same CC BY 4.0 BodyParts3D credit.

### Spinal cord

`public/models/hd/spinal-cord.glb` is a derived tube along the vertebral canal of the Open3Dmodel overview skeleton, built by `scripts/build-spinal-cord.mjs`. It has a cervical enlargement, a lumbar enlargement, and a conus medullaris, and the label says it is an approximation. The Open3Dmodel file [spinal-cord.glb](https://caskanatomy.info/open3dviewer/3dmodels/spinal-cord/spinal-cord.glb) (CC BY-SA 4.0) is only a thoracic segment. Its T6–T8 vertebrae match the overview skeleton after a per-bone similarity (scale 0.125), so that segment’s centerline guides the thoracic part of the tube. The rest of the cord is generated. The source GLB is not committed. ShareAlike applies to this derived mesh.

### Lower limb and full-body muscles

`public/models/hd/lower-limb.glb` is the Open3Dmodel lower limb (CC BY-SA 4.0), from [lower-limb-glb.zip](https://caskanatomy.info/open3dmodelfiles/lower-limb/lower-limb-glb.zip). `public/models/hd/torso-muscles.glb` is the Open3Dmodel thorax and abdomen muscle model, from the [Open3D viewer file](https://caskanatomy.info/open3dviewer/3dmodels/muscles-thorax-abdomen/muscles-thorax-abdomen.glb). Both sit in the same frame as the overview skeleton. The app mirrors right-side meshes. Each file has a meshoptimizer LOD. Same CC BY-SA 4.0 terms as the skeleton.

### Thoracic and abdominal organs

`public/models/hd/torso-organs.glb` is built by `scripts/build-bp3d-region.mjs`. The lung lobes, heart wall, liver, stomach, kidneys, pancreas, gallbladder, intestines, trachea, and esophagus come from the BodyParts3D PART-OF 99% OBJ archive (`partof_BP3D_4.0_obj_99.zip`). The spleen (`FMA7196`), urinary bladder (`FMA15900`), prostate (`FMA9600`), testes (`FMA7211`, `FMA7212`), epididymides (`FMA18256`, `FMA18257`), and seminal vesicles (`FMA19387`, `FMA19388`) are not in that 99% set. They are merged from the BodyParts3D 3.0 95% archive (`BodyParts3D_3.0_obj_95.zip`, release 2011-09-15) and placed with the same millimetre-to-skeleton transform. The same 95% archive supplies the eyeballs (`FMA12513`, split into left and right) and the external ears (`FMA52780`). The inner ear is not included. It also supplies the head and neck muscles (sternocleidomastoid, platysma, temporalis, masseter, digastric, suprahyoid and infrahyoid muscles, semispinalis capitis), the hyoid (`FMA52749`), and the thyroid cartilage (`FMA55099`). The source body is male: uterus, ovary, and a whole penis surface are not in the archive. Same CC BY 4.0 BodyParts3D credit. The OBJ zips are not committed.

`public/models/hd/skull-soft.glb` is the head and neck subset of that file: eyeballs, external ears, sternocleidomastoid, platysma, temporalis, masseter, digastric, suprahyoid and infrahyoid muscles, semispinalis capitis, the hyoid, and the thyroid cartilage. The Skull pack loads it with the coloured skull's placement, because those bones share the overview-skeleton frame. Built by `scripts/build-skull-soft.mjs`.

The published GLB stores unpaired midline bones in `Bones`, and paired bones and costal cartilages in `Bones_right` and `Cartilages_right`. The Open3D viewer mirrors those right-side groups across X = 0. This app does the same after load, then centers the result, scales it to 1.8 units tall, and places the feet on y = 0. That runtime mirror is an adaptation of the CC BY-SA model. Keep this attribution with any redistribution, and license adaptations under CC BY-SA 4.0.

### Upstream anatomy data

Open3Dmodel is based on predecessor models. Those licenses still apply to the underlying data:

- **Z-Anatomy** — Gauthier Kervyn and Marcin Zielinski. [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). https://github.com/Z-Anatomy/Models-of-human-anatomy
- **BodyParts3D** — Kousaku Okubo and The Database Center for Life Science, licensed under [CC BY-SA 2.1 Japan](https://creativecommons.org/licenses/by-sa/2.1/jp/). Cite as: “BodyParts3D, © The Database Center for Life Science licensed under CC Attribution-Share Alike 2.1 Japan.” https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html

No endorsement by Open3Dmodel, Z-Anatomy, BodyParts3D, or their authors is implied. The mesh is a teaching model, not a clinical scan.

## Draco decoder

`public/draco/` contains the glTF Draco decoder from three.js (`draco_decoder.js`, `draco_decoder.wasm`, `draco_wasm_wrapper.js`). Those files are from the [Google Draco](https://github.com/google/draco) project and are under the Apache License 2.0.

## Schematic pack models

`public/models/schematic-*.glb` are original geometry made for this app. They are dedicated to the public domain under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). They are not derived from BodyParts3D, Z-Anatomy, Open3Dmodel, or HuBMAP. Mesh names match the pack catalogs. Regenerate them with `npm run model`. See `public/models/SOURCE.txt`.
