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

Preview also serves port 4317 and the same `/api/explain` route.

## Study and quiz

- **Study** lists bones, muscles, and organs. Click the model or a list row. The catalog note is fixed; your notes are stored in `localStorage` under `anatomy-lab.notes.v1`.
- **Explode** separates layers. The slider, a spread gesture, Reset view, and the `R` key control the bench. Reset also returns the camera. `R` is ignored while typing in a field.
- **Quiz** asks eight name-the-part questions with multiple choice. Scoring stays in the browser.

## Gestures

MediaPipe HandLandmarker tracks one hand from the webcam. The preview is mirrored and draws the landmarks.

| Gesture | Result |
| --- | --- |
| Open palm, move | Orbit the camera |
| Pinch (thumb and index, brief) | Select the structure under the mouse cursor |
| Spread fingers | Explode layers. Relaxing the hand keeps the last amount |
| Pinch and drag | Zoom |
| Fist, brief hold | Reset camera and explode |

## Camera

The page asks for the webcam on load. Localhost is a secure context, so Chrome and Firefox can allow it without HTTPS. Another host needs HTTPS.

If permission is denied, or the hand model fails to load, use the mouse: drag to orbit, scroll to zoom, click to select. **Try camera again** retries `getUserMedia`.

## Gemini

Explanations use `@google/genai` on the server only (not the Vercel AI SDK). The default model is `gemini-2.5-flash`. Set `GEMINI_MODEL` in `.env.local` to override it.

```bash
GEMINI_API_KEY=your-key
GEMINI_MODEL=gemini-2.5-flash
```

Put the key in `.env.local`. Do not use a `VITE_` prefix. The Vite plugin in `server/explain-plugin.ts` reads the key for `npm run dev` and `npm run preview` and serves `POST /api/explain`. The browser sends the catalog name, catalog note, and your notes, then streams the reply. Select a structure and click **Explain**. Selecting a part does not call the API.

If the key is missing, the panel shows that `GEMINI_API_KEY` is not set. Restart the dev server after changing `.env.local`. `.env.local` is gitignored.

The prompt asks for location, function, brief clinical relevance, and neighboring structures, in an educational tone grounded on the catalog name and note.

## 3D model

`public/models/schematic-anatomy.glb` is an original schematic mannequin (a teaching diagram, not a clinical scan). It is dedicated to the public domain under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). It is not derived from BodyParts3D, Z-Anatomy, or other anatomy libraries. Mesh names match `src/data/catalog.json`. Regenerate with `npm run model`. See `public/models/SOURCE.txt`.
