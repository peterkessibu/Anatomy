# Open anatomy models

Anatomy Lab needs meshes a doctor can zoom into, with stable names, and a page that still opens quickly. Three open projects cover that. This note compares them and records the pipeline the app uses. It is not a clinical validation of any mesh.

## Sources

### Z-Anatomy

- Repository: https://github.com/Z-Anatomy/Models-of-human-anatomy
- What it is: a Blender application template of an adult male, built by Gauthier Kervyn and Marcin Zielinski. The GitHub copy was updated on 10 October 2026 (`Z-Anatomy.zip`, about 83 MB, plus `TA2.csv`).
- Coverage: whole-body layers (skeleton, muscles, vessels, nerves, organs), Terminologia Anatomica names, and cross-sections inside Blender.
- Format: Blender template, not a web mesh. `TA2.csv` is the terminology table.
- Labels: Terminologia Anatomica, plus translated name lists.
- License: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). `License.txt` requires attribution and ShareAlike for derivatives. The file also credits BodyParts3D as CC BY-SA 2.1 Japan.
- Extra assets inside that same license file are under other terms, including CC BY-NC-SA (inner ear, University of Dundee) and CC BY-NC (a kidney model). This app does not ship those files.
- Web performance: the Blender zip is the wrong runtime format. Decoding it in the browser would need a conversion step and would be far larger than a page should download up front.

### BodyParts3D

- Download: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html
- Readme used here: https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/README_e.html (the 2010-08-16 readme URL in older citations now redirects)
- What it is: one adult male reconstructed so each anatomical concept is its own polygon mesh, keyed by a Foundational Model of Anatomy (FMA) id. Release 4.0, May 2013, Database Center for Life Science (Kousaku Okubo).
- Coverage: thousands of element organs. Compound organs are lists of elements, not their own meshes. Good for an explode view because each part is a separate OBJ.
- Format: Wavefront OBJ. The 99% polygon-reduction IS-A archive (`isa_BP3D_4.0_obj_99.zip`) is about 136 MB and holds 2,234 element files. The PART-OF 99% archive is about 62 MB. The concept table `isa_parts_list.txt` is about 300 KB (`concept id`, `representation id`, English name).
- Labels: FMA id plus the FMA English name.
- License: the LATEST archive readme states [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) and asks for the credit “BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International.” The same page’s summary link still points at the CC BY-SA 2.1 Japan deed, and Z-Anatomy plus the project’s older pages still name CC BY-SA 2.1 Japan. Treat the database as attribution-required, and treat any mesh derived from it as ShareAlike as well, because the models we actually ship come through Open3Dmodel (below).
- Web performance: one OBJ per organ is the right granularity, and the wrong transport. Thousands of requests, no textures, and no levels of detail. Use the concept table for ids. Do not vendor the 136 MB OBJ zip.

### Open 3D Model

- Project: https://anatomytool.org/node/63858 and https://anatomytool.org/open3dmodel
- Credits: https://anatomytool.org/open3dmodel-credit
- Files: https://anatomytool.org/open3dmodel-create
- Viewer: https://caskanatomy.info/open3dviewer/
- What it is: a male model edited for teaching by anatomists at Leiden, Utrecht (Radboud), Maastricht (Hasselt), and Leuven, published as Draco glTF. It is built on Z-Anatomy and BodyParts3D. Bilateral structures are stored on the right; the viewer mirrors them.
- Coverage we use: whole-body skeleton, upper limb, lower limb, thorax and abdomen muscles, and a coloured skull. Heart, brain, and the thoracic and abdominal organs are not separate small GLBs there; those use BodyParts3D meshes built by `scripts/build-bp3d-region.mjs` and, for the organs, aligned to the skeleton frame.
- Format: Draco-compressed `.glb` with PBR materials (roughness 0.5, metalness 0, double sided). Upper limb is about 6.6 MB zipped / 6.9 MB unpacked, with group nodes such as `Arm - muscles` and `Forearm - arteries`. Coloured skull is about 1.1 MB.
- Labels: English anatomical names on the mesh nodes, close to Terminologia Anatomica wording. No FMA id in the file. Group names encode the system (bone, muscle, artery, vein, nerve, fascia).
- License: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Attribution and ShareAlike apply to the meshes and to adaptations, including the runtime mirror across X. No endorsement is implied. The viewer code is GPL-3.0; this app does not ship that viewer.
- Web performance: this is the format to serve. One file per region, Draco, textures already included, lazy-loaded when that pack opens.

## What we take from each

| Need | Choice | Why |
| --- | --- | --- |
| Runtime meshes | Open3Dmodel GLB | Already Draco, named, reviewed by anatomists, small enough to lazy-load |
| Layer and region split | Open3Dmodel group names | `muscles`, `arteries`, `veins`, `nerves`, `bones` match the existing peel HUD |
| Whole-body skeleton | Open3Dmodel overview skeleton | Already integrated, feet on y = 0, height 1.8 |
| FMA ids | BodyParts3D `isa_parts_list.txt` | Join English names to FMA. The OBJ archive stays on the archive site |
| Terminology authority | Z-Anatomy / TA | Names in the GLB are the labels. We do not unpack the Blender template |
| Organs (heart, brain, torso) | BodyParts3D 99% OBJ via `scripts/build-bp3d-region.mjs`. Spleen is the 3.0 95% surface `FMA7196`, because the 99% archive has none | No small Open3D organ file. The schematic GLB stays as the fallback if the Draco file fails |
| NC-licensed Z-Anatomy parts | Not used | Inner ear and the NC kidney must not be copied |

## Pipeline

`npm run models:hd` (`scripts/prepare-hd-models.mjs`):

1. Download the Open3Dmodel upper-limb and coloured-skull GLB zips into `tmp/hd-source/` (gitignored).
2. Download the BodyParts3D concept table and match mesh names to FMA ids. Write `public/models/hd/fma.json`.
3. Re-encode each GLB with `@gltf-transform` and Draco. Keep the smaller of the re-encode and the upstream file.
4. Write a simplified LOD (`*.lod.glb`) with meshoptimizer at about half the vertices, error-limited so thin nerves are not collapsed away.
5. Copy the chosen files to `public/models/hd/` with `manifest.json` (sha256, source URL, license).

The app lazy-loads a region only when that pack is open. The Crisp / Fast control picks the full mesh or the LOD and caps the pixel ratio. If a file is missing, the schematic pack stays on screen.

ShareAlike: adaptations of these meshes, including the mirrored left side, stay under CC BY-SA 4.0. Credits are in the header, `ATTRIBUTIONS.md`, and the README.
