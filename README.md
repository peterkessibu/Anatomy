# Anatomy

Anatomy Lab is a browser study bench for medical students. A schematic 3D mannequin can be orbited, exploded, quizzed, and explained with Gemini. Hand gestures run on-device with MediaPipe. The mouse works when the camera is unavailable.

## Install

```bash
npm install
cp .env.example .env.local
```

`npm install` copies the MediaPipe wasm files out of the package and downloads the HandLandmarker model into `public/mediapipe/` (gitignored). That folder is required for gesture tracking.

## Develop

```bash
npm run dev
```

Open [http://localhost:4317](http://localhost:4317). The dev server is pinned to port 4317.

## Build

```bash
npm run build
npm run preview
```

Preview also serves port 4317 and the same `/api/explain`, `/api/socratic/ask`, and `/api/socratic/grade` routes.

## Study, quiz, and the bench

- **Study** lists bones, muscles, organs, and coverings for the current pack. Click the model or a list row. The catalog note is fixed; your notes are stored in `localStorage` under `anatomy-lab.notes.v1`.
- **Packs** switch the catalog and the camera frame. Full body is the default. Upper limb loads `upper-limb.glb`. Heart & vessels, Skull, and Neuro filter the full mannequin and frame the region. The choice is stored in `anatomy-lab.pack.v1`.
- **Dissection layers** run Skin → Fascia → Muscle → Bone. The bench opens at Muscle so skin and fascia stay out of the way. The layer buttons on the right of the stage set the depth. Bone and organs stay visible at every depth. Selecting a hidden structure peels back to its layer.
- **Explode** separates meshes inside the current layer. The slider, a spread gesture, Reset view, and the `R` key control the bench. Reset also returns the camera to the pack frame. `R` is ignored while typing in a field.
- **Pathology** tints and slightly enlarges the highlighted meshes. It is a visual stand-in, not a pathology model.
- **Quiz** draws name-the-part questions from the current pack, or **Which side?** for left/right pairs. Scoring stays in the browser. A correct answer lengthens that structure’s review interval. A miss is due again in about 10 minutes.
- **Review** is the local spaced-repetition deck (`anatomy-lab.srs.v1`). Due cards in the current pack are shown one at a time. Reveal, then grade Again, Hard, Good, or Easy. Again is about 10 minutes. Hard is a short interval. Good and Easy follow a simple SM-2 style schedule (about 1 day, then 6 days, then interval × ease). **Queue this pack** makes the pack’s structures due now.
- **Cases** are short vignettes. Full body lists every case; other packs list their own. Choosing a case highlights the implicated meshes and can request a Gemini explanation of the primary structure.
- **Socratic** asks Gemini for one free-text question from the pack, then grades a written answer as correct, partial, or incorrect with a short rationale. Nothing is sent until you click.

## Gestures

MediaPipe HandLandmarker tracks one hand from the webcam. The preview is mirrored and draws the landmarks. The mouse path stays available when the camera is denied.

| Gesture | Result |
| --- | --- |
| Open palm, move | Orbit the camera |
| Pinch (thumb and index, brief) | Select the structure under the mouse cursor |
| Spread fingers | Explode layers. Relaxing the hand keeps the last amount |
| Pinch and drag | Zoom |
| Thumb and middle finger pinch, drag up | Peel one layer deeper (Skin → Fascia → Muscle → Bone) |
| Thumb and middle finger pinch, drag down | Restore one layer |
| Fist, brief hold | Reset camera and explode |

Index pinch is select and zoom. Middle-finger pinch is peel, so the two do not share a gesture. Spread remains explode.

## Camera

The page asks for the webcam on load. Localhost is a secure context, so Chrome and Firefox can allow it without HTTPS. Another host needs HTTPS.

If permission is denied, or the hand model fails to load, use the mouse: drag to orbit, scroll to zoom, click to select. **Try camera again** retries `getUserMedia`.

## Gemini

Explanations use `@google/genai` on the server only (not the Vercel AI SDK). The default model is `gemini-2.5-flash`. Set `GEMINI_MODEL` in `.env.local` to override it.

```bash
GEMINI_API_KEY=your-key
GEMINI_MODEL=gemini-2.5-flash
```

Put the key in `.env.local`. Do not use a `VITE_` prefix. The Vite plugin in `server/explain-plugin.ts` reads the key for `npm run dev` and `npm run preview`. It serves:

- `POST /api/explain` — streams a plain-text explanation. The browser sends the catalog name, catalog note, and your notes (or the case vignette). Select a structure or case and click **Explain**. Selecting a part does not call the API.
- `POST /api/socratic/ask` — JSON `{ question }` from the pack name and a short catalog list.
- `POST /api/socratic/grade` — JSON `{ verdict, rationale }` with `verdict` of `correct`, `partial`, or `incorrect`.

If the key is missing, the panel shows that `GEMINI_API_KEY` is not set. Restart the dev server after changing `.env.local`. `.env.local` is gitignored.

The prompt asks for location, function, brief clinical relevance, and neighboring structures, in an educational tone grounded on the catalog name and note.

## 3D model

`public/models/schematic-anatomy.glb` is an original schematic mannequin (a teaching diagram, not a clinical scan). `public/models/upper-limb.glb` is the same generator, limited to the upper limb and its coverings. Both are dedicated to the public domain under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). They are not derived from BodyParts3D, Z-Anatomy, or other anatomy libraries. Mesh names match `src/data/catalog.json` and `src/data/coverings.json`. Regenerate with `npm run model`. See `public/models/SOURCE.txt`.
