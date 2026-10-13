# Performance baseline

Measured on `main` at `235e849` (13 Oct 2026). No loading or compression behavior was changed. Figures are binary megabytes (1 MiB = 1,048,576 bytes) unless noted.

Method: file sizes from the working tree and `git ls-files`. The production client was `npx tsc -b && npx vite build` (Vite 7.3.6). Transfer and memory were taken in headless Chrome 154 at 1440×900 with SwiftShader, cache disabled, against `vite preview` on `127.0.0.1:4320`. JS heap is `performance.memory.usedJSHeapSize` with `--enable-precise-memory-info`. GPU counts are `WebGLRenderer.info` from that same session (a one-line probe in the preview bundle only; it is not in this commit). Hand tracking “on” used a fake 640×480 camera so MediaPipe actually started. “Off” is the real headless result: no camera, so the landmarker never loads.

## 1. Repo and storage

| What | Size |
| --- | --- |
| GitHub `size` for `peterkessibu/Anatomy` | 40.1 MB (41,032 KB, GitHub’s own figure) |
| Files tracked by git, on disk | 44.3 MB (132 files, 46,497,975 bytes) |
| `.git` directory | 54 MB (`git count-objects`: 48.4 MB loose, 3.4 MB pack) |
| `public/models` | 42.9 MB of GLB across 26 files, plus 48 KB of JSON |
| `public/draco` | 0.73 MB (decoder JS + wasm) |
| `public/mediapipe` | 39.7 MB, **gitignored**, copied at install |
| `node_modules` | 376 MB, not in git |
| `dist` after this build | 85.1 MB, gitignored (it copies `public/`, including MediaPipe) |
| `tmp/hd-source` | 20 MB, gitignored upstream zips |
| Whole working tree, including those | 618 MB |

Almost all of the git repo is `public/` (43.7 MB). There is no Git LFS. The packfile is small because the current clone still has the large blobs as loose objects; GitHub’s 40.1 MB is the packed repo.

### Top 20 tracked files

| Size | File |
| --- | --- |
| 5.83 MB | `public/models/hd/upper-limb.glb` |
| 5.17 MB | `public/models/hd/lower-limb.glb` |
| 4.92 MB | `public/models/hd/torso-muscles.glb` |
| 4.17 MB | `public/models/hd/upper-limb.lod.glb` |
| 3.80 MB | `public/models/hd/lower-limb.lod.glb` |
| 3.67 MB | `public/models/hd/torso-organs.glb` |
| 3.60 MB | `public/models/hd/torso-muscles.lod.glb` |
| 3.26 MB | `public/models/skeleton.glb` |
| 2.36 MB | `public/models/hd/skull-soft.glb` |
| 1.08 MB | `public/models/hd/skull.glb` |
| 1.06 MB | `public/models/hd/brain.glb` |
| 0.97 MB | `public/models/hd/skull.lod.glb` |
| 0.68 MB | `public/models/hd/heart.glb` |
| 0.50 MB | `public/models/hd/lymph.glb` |
| 0.49 MB | `public/draco/draco_decoder.js` |
| 0.38 MB | `public/models/hd/torso-membranes.glb` |
| 0.37 MB | `public/models/hd/skin.glb` |
| 0.32 MB | `public/models/schematic-anatomy.glb` |
| 0.24 MB | `public/models/hd/female-pelvis.glb` |
| 0.18 MB | `public/draco/draco_decoder.wasm` |

On a machine that has installed and built, the largest files are not these. They are the gitignored MediaPipe copies (`vision_wasm_internal.wasm` and `vision_wasm_module_internal.wasm` at 10.64 MB each, `vision_wasm_nosimd_internal.wasm` at 10.00 MB, `hand_landmarker.task` at 7.46 MB) and the same GLBs copied again into `dist/`.

### By type

| Type | Files | Bytes | Notes |
| --- | --- | --- | --- |
| `.glb` | 26 | 42.89 MB | All of `public/models` |
| JPEG inside those GLBs | 572 images | 11.36 MB | No standalone PNG, WebP, or KTX2 |
| Unique JPEGs (LOD files repeat the full set) | — | 6.39 MB | LOD byte length of the images matches the crisp file |
| `.wasm` + Draco JS in `public/draco` | 3 | 0.73 MB | Tracked |
| MediaPipe wasm + task | 4 large files | 38.7 MB | Gitignored |
| JSON / text in `public/models` | 4 | 0.05 MB | `fma.json`, manifests |

### Compression already applied

Every HD GLB and `skeleton.glb` requires `KHR_draco_mesh_compression` on every primitive. The six schematic GLBs (0.81 MB together) have no mesh compression; gzip takes `schematic-anatomy.glb` from 0.32 MB to 0.05 MB.

`EXT_meshopt_compression` is not in any file. `meshoptimizer` is used only as a simplifier (`ratio: 0.45`) to build the `.lod.glb` files, which are then Draco-encoded again. Those LODs keep the original JPEGs, so they are only 26–28% smaller than the crisp muscle files.

No `KHR_texture_basisu` and no `.ktx2`. Images are JPEG. The biggest are 2024×2024 (limb and torso muscles) and 1024×1024 (skeleton and skull). As RGBA8 that is about 179 MB for upper limb, 134 MB for torso muscles, 246 MB for the skeleton, and 112 MB for the skull. The skeleton path disposes those maps and swaps in a solid bone material, so they are not the steady-state GPU set.

## 2. Download

`dist` is 85.1 MB because Vite copies `public/` (models 42.9, MediaPipe 39.7, Draco 0.7) plus the bundle.

| Build output | Raw | Gzip |
| --- | --- | --- |
| `dist/assets/index-CPnurGj5.js` | 1.79 MB (1,877.40 kB) | 0.48 MB (505.93 kB, Vite’s figure) |
| `dist/assets/index-CcmvmwhG.css` | 13.3 kB | 3.5 kB |
| `dist/` total | 85.1 MB | GLBs barely shrink |

The preview server gzip-compressed JS, CSS, and `hand_landmarker.task`, and sent GLBs and the MediaPipe wasm at raw size. Wire sizes below are what Chrome actually received.

### Camera off (default headless)

Default screen is Full body, Crisp, Bone layer. First load transferred **25.95 MB** (27,213,084 bytes, 16 GLBs plus the app).

| Piece | Wire |
| --- | --- |
| HD + skeleton + schematics | 25.17 MB |
| App JS | 0.48 MB |
| Draco wasm | 0.18 MB |
| Google fonts | 0.10 MB |
| CSS, `fma.json`, HTML, favicon | under 0.02 MB |

Largest requests: upper limb 5.83, lower limb 5.17, torso muscles 4.92, torso organs 3.67, skeleton 3.26. `useGLTF.preload` also pulls every other schematic (0.50 MB) even though only the full-body schematic is on screen.

Clicking Full body again transferred nothing. Heart then added **0.69 MB** (`heart.glb` + `heart-membranes.glb`). Neuro (brain) added **1.06 MB** (`brain.glb` + `dura.glb`). Skull added **3.44 MB**. Upper limb added **nothing**: `upper-limb.glb` had already been fetched for Full body.

The Bone layer does not draw those muscle and organ meshes (284 draw calls, 2 textures), but their files are still requested up front. Of the 25.95 MB, about **21.1 MB** is HD that the opening bone view does not draw (limb muscles, torso muscles, organs, lymph, membranes, skin, female pelvis).

### Camera on (fake 640×480)

The same Full body load transferred **42.22 MB**. The extra **16.27 MB** is MediaPipe: `vision_wasm_internal.wasm` at 10.64 MB (uncompressed on the wire; gzip would be 3.12 MB), `hand_landmarker.task` at 5.56 MB (7.46 MB raw), and a 0.07 MB JS wrapper. The other two wasm builds (nosimd, module) were not requested.

## 3. RAM

`performance.memory` used heap, then `renderer.info`. Triangles and draw calls are the frame that was on screen. Geometries and textures are still allocated, including ones no longer drawn.

### Hand tracking off

| Stage | JS heap | Geometries | Textures | Draw calls | Triangles |
| --- | --- | --- | --- | --- | --- |
| Full body, settled | 180.4 MB | 309 | 2 | 284 | 1,246,228 |
| Full body clicked again | 180.5 MB | 309 | 2 | 284 | 1,246,228 |
| Heart | 186.7 MB | 385 | 2 | 78 | 194,502 |
| Neuro (brain) | 195.6 MB | 436 | 2 | 53 | 330,916 |
| Skull | 224.2 MB | 523 | 30 | 89 | 1,041,320 |
| Upper limb | 230.6 MB | 1,024 | 112 | 512 | 1,300,147 |
| Back to Full body | 230.9 MB | 1,024 | 112 | 284 | 1,246,228 |

Chrome’s `Performance.getMetrics` `JSHeapUsedSize` read 17–28 MB for the same moments. It does not match `performance.memory` here; the precise `performance.memory` figure is the one large enough to hold the decoded meshes, so that is the number used above.

Returning to Full body restores the original draw (284 calls, 1,246,228 triangles) and does **not** free the rest. Heap stays about **50 MB** higher. Geometries stay at 1,024 (715 extra) and textures at 112 (110 extra). `sourceCache` / `modelCache` in `hdLoader.ts` keep every loaded group, and unmounting a pack does not call `dispose` on those geometries or textures.

The 112 textures are the skull set plus the upper-limb set. At RGBA8 the JPEGs in those two files are about 112 MB and 179 MB. That is width × height × 4 from the JPEG headers, not a driver query. They are still counted after leaving those packs.

### Hand tracking on

Same route, fake camera, landmarker running (the live gesture hint was showing).

| Stage | JS heap | Geometries | Textures | Triangles |
| --- | --- | --- | --- | --- |
| Full body, settled | 190.0 MB | 309 | 2 | 1,246,228 |
| Heart | 196.3 MB | 391 | 2 | 194,502 |
| Neuro | 205.4 MB | 447 | 2 | 330,916 |
| Skull | 234.3 MB | 535 | 30 | 1,041,320 |
| Upper limb | 240.5 MB | 1,036 | 112 | 1,300,147 |
| Back to Full body | 240.7 MB | 1,036 | 112 | 1,246,228 |

Hand tracking adds about **9.6 MB** of JS heap and no three.js geometries. The retention after touring packs is the same shape: heap stays ~51 MB above the opening Full body sample, and geometries/textures are not released.

A spot check that flipped Crisp to Fast after that tour did not change the drawn triangle count within 8 seconds (the bone view is still the skeleton, which has no LOD). Heap rose further, which fits the LOD files arriving as extra cached copies rather than replacements.

## 4. What would save the most

Ranked by what this baseline actually measured. Savings are projections, not a second implementation.

1. **Lazy region and layer loading.** Opening Full body on Bone already downloads ~21 MB of muscle, organ, skin, lymph, and membrane GLBs that are not drawn, and every schematic pack is preloaded. Deferring those until the layer or pack is opened is about **21 MB** off the first load and is the main reason the heap is already **180 MB** before any other pack is visited. Heart is only 0.69 MB and the brain 1.06 MB once you do open them; they are not the first-load problem.

2. **Dispose or evict caches when a pack is left.** After Heart, Neuro, Skull, and Upper limb, returning to Full body kept **+50 MB** heap, **+715 geometries**, and **+110 textures**, while the frame went back to the original 284 draws. Dropping `sourceCache` / `modelCache` and calling `dispose` would return that. The uploaded skull and upper-limb JPEGs are on the order of **290 MB** of RGBA8 if they stay resident.

3. **Hand tracking only after a camera exists, and gzip the wasm.** The off path already skips MediaPipe. Forcing it on costs **16.3 MB** on the wire and **9.6 MB** of heap. The wasm was sent uncompressed (10.64 MB; gzip is 3.12 MB), so a server that compresses wasm saves about **7.5 MB** even when the feature is used. A smaller camera (the tracker asks for 640×480) does not shrink that download; the weight files dominate.

4. **LOD as the default for the three muscle files.** Crisp upper limb, lower limb, and torso muscles are 4.35 MB larger on disk than their LODs (5.83→4.17, 5.17→3.80, 4.92→3.60). The LODs still carry the full JPEG payload, so this is a geometry-only file saving. It shows up when those meshes are drawn, not on the bone layer, whose 1.25 million triangles are the skeleton.

5. **Texture compression or smaller maps.** There is no KTX2. Unique JPEGs are only ~6.7 MB inside the files, but 2024² maps expand to ~179 MB RGBA8 for upper limb alone. Basis/KTX2 or smaller atlases is the GPU-memory lever once a textured pack is opened. Draco will not help further: HD and the skeleton are already Draco. Meshopt is not stored in the files.

6. **Mirroring.** The file stores one side. `mirrorRight` clones each right-side geometry and flips it, so bilateral meshes hold a second vertex buffer. That costs RAM, not a second download. Sharing one buffer (negative scale, or a single mirrored draw) would drop that copy. This run could not split that copy out of the 309 geometries.

7. **CDN or Git LFS.** The git repo is already ~40 MB. LFS would move the same GLBs, not shrink them. A CDN mainly helps repeat visits: the GLBs are cacheable and barely gzip, while the wasm and JS do compress. The 618 MB working tree is `node_modules`, a second copy in `dist`, the gitignored MediaPipe runtime, and `tmp/` source zips, not the git history.
