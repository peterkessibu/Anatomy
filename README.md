# Anatomy

Anatomy Lab is a browser study bench for medical students. Schematic 3D models can be orbited, peeled by dissection layer, exploded, quizzed, and explained by GLM on Together AI. Hand gestures run on-device with MediaPipe. The mouse works when the camera is unavailable.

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

Open [http://localhost:4317](http://localhost:4317). The dev server is pinned to port 4317. Signed-out visitors see the Mambo landing page. **Get started** opens onboarding at `/lab`. Signed-in visitors go straight to the bench. Connecting your own Convex account is in [docs/convex-setup.md](docs/convex-setup.md).

The first visit asks for an email and a password, then a name, role, institution, optional year or specialty, and a goal. The account and profile are stored in Convex. This browser keeps a copy in `localStorage` (`anatomy-lab.profile.v1`) for the first paint and as a fallback. An existing local profile is copied into Convex after the first sign-in. **Hi, {name}** in the header edits the profile or signs out. Sign out ends the Convex Auth session and clears the local copy. Explain and voice include the role when a profile is saved.

Without `VITE_CONVEX_URL`, the same form stays on this device only, so the bench still opens for local UI work.

## Convex

Accounts and profiles are stored in Convex. Step-by-step setup for your own account, locally and on Vercel, is in [docs/convex-setup.md](docs/convex-setup.md).

This app already has a `convex/` folder. Skip `npm create convex`. Locally, `npx convex dev` writes `VITE_CONVEX_URL` to `.env.local`, then `npx @convex-dev/auth --web-server-url http://localhost:4317` sets `JWT_PRIVATE_KEY`, `JWKS`, and `SITE_URL` on that dev deployment. Run `npm run dev` in a second terminal.

On Vercel the build command is `npx convex deploy --cmd 'npm run build'`, with `CONVEX_DEPLOY_KEY` set from the Convex dashboard production deploy key. Production needs its own `SITE_URL` and auth keys. Enable Web Analytics in the project’s Analytics tab. Password sign-in is the default. Resend OTP is optional and is described in the setup guide.

## Build

```bash
npm run build
npm run preview
```

`npm run build` regenerates the schematic GLB files, typechecks, and bundles the app. Preview also serves port 4317 and the same `/api/explain` and `/api/socratic` routes.

## Lab packs

The pack bar under the title switches the catalog, the model, and the camera frame.

| Pack | What you see |
| --- | --- |
| Full body | Reference skeleton, muscles, organs including the spleen, a labelled spinal-cord approximation, a Male/Female pelvis, a Lymph layer, and skin on the Skin layer |
| Upper limb | Shoulder girdle through the wrist, both sides, with the brachial artery and median nerve |
| Lower limb | Hip to ankle, both sides, with quadriceps, gastrocnemius, the femoral artery, and the sciatic nerve |
| Heart & vessels | Chambers, valves, great vessels, and coronary trunks |
| Skull | Vault and facial bones, plus temporalis |
| Neuro | Cerebral gyri, cerebellum, brainstem, ventricles, corpus callosum, and optic nerves |

Pick a pack, then click a row in the list or the model. Search filters the current layer of that pack.

## Dissection layers

The layer HUD on the right of the stage peels the model: **All → Skin → Fascia → Muscle → Bone**. All is the everyday study view (skin and fascia hidden). Each deeper step hides the layers above it. Packs only show the steps they contain.

- Click a layer in the HUD, or
- Point with the index finger and flick down to peel deeper. Flick up to restore a layer. The mouse HUD works when the camera is off.

Reset view and the `R` key restore the camera and the explode amount. They leave the dissection layer where it is.

## Study and quiz

- **Study** lists the structures on the current layer. Click the model or a list row. The catalog note is fixed; your notes are stored in `localStorage` under `anatomy-lab.notes.v1` (pack-scoped for the regional models).
- **Explode** separates layers. The slider, a spread gesture, Reset view, and the `R` key control the bench. Reset also returns the camera. `R` is ignored while typing in a field.
- **Quiz** asks up to eight name-the-part questions from the current pack. Each answer is written into the spaced-repetition deck.

## Spaced repetition

**Review** is an Anki-style SM-2 deck kept in `localStorage` under `anatomy-lab.srs.v1`.

1. Take a Quiz, a laterality drill, a pathology drill, or a Socratic question.
2. A miss stays **due now** and shows up under Due today. A correct answer is due tomorrow, then in six days, then by the ease factor.
3. Open **Review**. The badge on the tab is the due count. **Review due** highlights each due structure and asks you to name it. The pack switches with the card.

Clear deck wipes only that local key.

## Clinical cases

Open **Cases** and choose a vignette. The bench jumps to that pack, highlights the focus structure in teal, and marks neighbors in blue. **Explain** sends the vignette plus the catalog note to the model. It teaches the anatomy of the vignette and does not add a diagnosis.

## Compare

**Compare** has two drills.

- **Pathology** lists schematic findings (enlarged heart, smaller lung, shifted clavicle, dropped biceps, thick left ventricle, inward parietal bone, swollen cerebrum). Toggle Healthy / Pathology, or **Start drill** and say which one is on the bench. **Explain** asks the model to talk through the comparison.
- **Laterality** asks left or right for a highlighted pair in the current pack. Full body, Upper limb, Lower limb, Skull, and Neuro have pairs. Answers go into the review deck.

## Socratic quiz

Open **Socratic**, select a structure, and click **Ask a question**. The server asks the model for one free-text question grounded on the catalog note. The expected answer stays on the server. Submit a few sentences and **Submit answer** grades it through `POST /api/socratic`. The score (0–5) updates the review deck. Pass is 4 or 5.

Both generation and grading call Together AI from the server. The API key is never sent to the browser.

## Gestures

MediaPipe HandLandmarker tracks up to two hands from the webcam. A compact mirrored thumbnail sits at the top left and draws the landmarks over the video. Landmarks and the derived cursor are smoothed with a One Euro filter. Distances are divided by hand size (wrist to middle-finger MCP), fingers are scored from joint angles, and low-confidence frames are ignored. Poses use separate enter and exit thresholds, a short hold before a discrete action, and a cooldown so one pose does not fire twice. Orbit and zoom use a dead zone, a speed clamp, and a brief coast after you release. The first stable open palm stores a hand-size baseline in `localStorage` (`anatomy-gesture-calibration`). Until then the thumbnail says “Show an open palm to calibrate”; tracking still runs on the default thresholds. The hint bar under the header stays one line. **?** opens the gesture list, a sensitivity slider, and a checkbox for each gesture (`anatomy-gesture-settings`). A short chip names the action when a gesture is recognised.

| Gesture | Result |
| --- | --- |
| Open palm, move | Orbit the camera |
| Pinch (thumb and index, brief) | Select the structure under the mouse cursor |
| Spread fingers | Explode layers. Relaxing the hand keeps the last amount |
| Pinch and drag | Zoom |
| Fist, brief hold | Reset camera and explode |
| Index point, flick down | Peel to the next dissection layer |
| Index point, flick up | Restore the previous dissection layer |
| Index point, flick left or right | Previous or next visible structure |
| Two-hand pinch, spread apart or together | Zoom |
| Two open hands, rotate | Twist the model |
| Thumbs up | Next quiz question after an answer is chosen. It does not pick the answer |
| Thumbs down | Skip the quiz question |
| Peace (index and middle) | Toggle labels in Study and Socratic |
| Three fingers | Next region pack, unless a quiz or case has the pack locked |
| OK sign | Show or hide the study details |
| Pinch and hold | Isolate the selected part. Pinch again to restore the rest |
| Palm push (open hand moving toward the camera) | Move the camera back |

## Camera

The webcam stays off until **Turn camera on** in the thumbnail. Mouse and voice work with no camera. The hand-tracking library, wasm, and model download when the lab opens, so gestures are ready before the camera starts. The thumbnail says “Gestures ready” once that download finishes. It says “Loading hand tracking…” only if the camera is turned on before the download finishes. The signed-out landing page does not load those files. Localhost is a secure context, so Chrome and Firefox can allow the camera without HTTPS. Another host needs HTTPS.

If permission is denied, or the hand model fails to load, use the mouse: drag to orbit, scroll to zoom, click to select, and use the layer HUD to peel. **Try camera again** retries `getUserMedia`.

## Together AI

Explanations and Socratic grading call the [Together AI](https://docs.together.ai/reference/chat-completions-1) chat completions API from the server only. There is no SDK: `server/together.ts` uses `fetch`. The default model is `zai-org/GLM-5.3`, with thinking turned off so answers start streaming straight away. Set `TOGETHER_MODEL` in `.env.local` to use another model, such as the cheaper `zai-org/GLM-5.3-Flash`.

```bash
TOGETHER_API_KEY=your-key
TOGETHER_MODEL=zai-org/GLM-5.3
```

Put the key in `.env.local`. Do not use a `VITE_` prefix. The Vite plugin in `server/explain-plugin.ts` reads the key for `npm run dev` and `npm run preview`.

- `POST /api/explain` streams a study or case explanation. The browser sends the catalog name, catalog note, your notes, and a vignette when you are in a case or comparison.
- `POST /api/socratic` with `{ "action": "ask", "name", "note" }` returns a question id. `{ "action": "grade", "id", "answer" }` returns a score and feedback. The rubric never leaves the server.

Select a structure and click **Explain**, or open Socratic and click **Ask a question**. Selecting a part does not call the API.

If the key is missing, the panel shows that `TOGETHER_API_KEY` is not set. Restart the dev server after changing `.env.local`. `.env.local` is gitignored.

## Voice

Tap the small mic on the control bar once to start talking. It keeps listening until you tap it again. Say what you want (“dissect the heart”, “peel to bone”, “zoom in”). The bench acts, Mambo confirms in a sentence, and it waits for the next instruction. Ask about a part (“what does this do?”, “what's it next to?”) and Mambo shows it, then explains from the catalog note. Ask for more to go further. Talking over Mambo cuts it off.

Voice runs on the [Deepgram Voice Agent](https://developers.deepgram.com/docs/voice-agent). One WebSocket carries 16 kHz PCM up and 24 kHz PCM back. Deepgram does the listening (`flux-general-en`, which detects the end of a turn), the thinking (`gpt-4o-mini` with the bench's tools), and the speaking (`aura-2-thalia-en`). Tools run in the browser, and the result goes back to the agent. The models are set in `src/lib/voiceModel.ts`. The browser does not use `SpeechRecognition` or `speechSynthesis`.

```bash
DEEPGRAM_API_KEY=your-key
```

`POST /api/voice-token` asks Deepgram for a 30-second token with the server key. The browser uses that token only to open the socket. The key never goes to the browser. If the microphone is missing or blocked, a one-line text box sends the same turn. A typed-only session closes after a minute without a new turn.

Raise the thumb and pinky to start or stop listening without the button. Point at the model and say “dissect this”. The pointed part wins over the current selection for about a second and a half after you lower your hand. One hand can point while the other makes the sign.

Restart the dev server after adding `DEEPGRAM_API_KEY`. Without the key the caption says it is not set. Typed commands that the bench already understands, such as “dissect the heart”, “go deeper”, “what’s this”, and “put it back”, still run. Mambo says so when a part has no mesh.

The explain prompt asks for location, function, brief clinical relevance, and neighboring structures, in an educational tone grounded on the catalog name and note.

## 3D models

Schematic pack files (`public/models/schematic-*.glb`) are original teaching diagrams, not clinical scans. They are dedicated to the public domain under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Mesh names match the pack catalogs. Regenerate with `npm run model`. See `public/models/SOURCE.txt`.

The full-body view loads a reference skeleton from `/models/skeleton.glb`. It is centered, scaled to 1.8 units, and stands on y = 0. Full body opens on the All layer so the high-definition muscles, organs, and skeleton are the first view. Draco decoding uses `/draco/`. If that file fails to load, a toast appears and the schematic mannequin stays usable.

Full body, Upper limb, Lower limb, Skull, Heart, and Neuro lazy-load higher-definition meshes from `public/models/hd/`. Female pelvic organs are shown with the Male/Female control. **Crisp** uses the full mesh and a higher pixel ratio. **Fast** uses a simplified LOD where one exists, and a lower pixel ratio otherwise. Refresh those files with `npm run models:hd`. License terms are in `ATTRIBUTIONS.md`, linked from the app as Licenses.
