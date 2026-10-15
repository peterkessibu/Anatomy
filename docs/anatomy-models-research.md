# Anatomy meshes

License terms for the meshes in this app are recorded in `ATTRIBUTIONS.md`. The interface links there as Licenses and does not repeat project names.

Schematic packs under `public/models/schematic-*.glb` are original teaching diagrams. Higher-definition files live in `public/models/hd/`. `npm run models:hd` refreshes the region meshes from local archives placed in `tmp/hd-source`. Checksums are in `public/models/hd/manifest.json`.

The app lazy-loads a region only when that pack is open. Crisp uses the full mesh and a higher pixel ratio. Fast uses a simplified LOD where one exists, and a lower pixel ratio otherwise. If a file is missing, the schematic pack stays on screen.
