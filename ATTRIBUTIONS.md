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
