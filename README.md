# Anatomy

Anatomy Lab is a browser study bench for medical students. Schematic 3D models can be orbited, peeled by dissection layer, exploded, quizzed, and explained with Gemini. Hand gestures run on-device with MediaPipe. The mouse works when the camera is unavailable.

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

The first visit asks for an email and a password, then a name, role, institution, optional year or specialty, and a goal. The account and profile are stored in Convex. This browser keeps a copy in `localStorage` (`anatomy-lab.profile.v1`) for the first paint and as a fallback. An existing local profile is copied into Convex after the first sign-in. **Hi, {name}** in the header edits the profile or signs out. Sign out ends the Convex Auth session and clears the local copy. Explain and voice include the role when a profile is saved.

Without `VITE_CONVEX_URL`, the same form stays on this device only, so the bench still opens for local UI work.

## Convex

This app already has a `convex/` folder. Do not run `npm create convex`.

```bash
npx convex dev
```

Log in with your own Convex account when the CLI asks. That writes `CONVEX_DEPLOYMENT` and `VITE_CONVEX_URL` to `.env.local` (gitignored) and pushes the functions. `npm run convex:dev` is the same command.

Then generate the auth keys and set `SITE_URL` (the URL of this app, such as `http://localhost:4317`):

```bash
npx @convex-dev/auth
```

The wizard sets `JWT_PRIVATE_KEY`, `JWKS`, and `SITE_URL` on the deployment. Do not commit those values, a deploy key, or `.auth-keys.json`.

Password sign-in is the default. It does not send email, so no Resend account is required. Passwords must be at least 8 characters.

### Email codes later (Resend)

To require an email code on sign-up, install `resend` and `@oslojs/crypto`, set `AUTH_RESEND_KEY` with `npx convex env set AUTH_RESEND_KEY <key>`, and change `convex/auth.ts` to `Password({ verify: ResendOTP })` using a Resend OTP provider. Password reset uses `Password({ reset: ResendOTPPasswordReset })`. A code-only sign-in (no password) is the `Email` provider from `@convex-dev/auth/providers/Email` with `signIn("resend-otp", formData)`. See [Passwords](https://labs.convex.dev/auth/config/passwords) and [OTPs](https://labs.convex.dev/auth/config/otps).

### Vercel

Set the build command to:

```bash
npx convex deploy --cmd 'npm run build'
```

Add `CONVEX_DEPLOY_KEY` in the Vercel project environment (Convex dashboard → production deployment → deploy key). The deploy command injects `VITE_CONVEX_URL` for the build. Also set `SITE_URL` on the production deployment to the Vercel URL, and run `npx @convex-dev/auth` against that deployment so `JWT_PRIVATE_KEY` and `JWKS` exist there. Keep `GEMINI_API_KEY` in Vercel as well. Never put `CONVEX_DEPLOY_KEY`, `JWT_PRIVATE_KEY`, or `JWKS` in the repo.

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
| Full body | Reference skeleton, Open3Dmodel muscles, BodyParts3D organs including the spleen, a labelled spinal-cord approximation, a Male/Female pelvis, a Lymph layer, and BodyParts3D skin on the Skin layer |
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

Open **Cases** and choose a vignette. The bench jumps to that pack, highlights the focus structure in teal, and marks neighbors in blue. **Explain** sends the vignette plus the catalog note to Gemini. It teaches the anatomy of the vignette and does not add a diagnosis.

## Compare

**Compare** has two drills.

- **Pathology** lists schematic findings (enlarged heart, smaller lung, shifted clavicle, dropped biceps, thick left ventricle, inward parietal bone, swollen cerebrum). Toggle Healthy / Pathology, or **Start drill** and say which one is on the bench. **Explain** asks Gemini to talk through the comparison.
- **Laterality** asks left or right for a highlighted pair in the current pack. Full body, Upper limb, Lower limb, Skull, and Neuro have pairs. Answers go into the review deck.

## Socratic quiz

Open **Socratic**, select a structure, and click **Ask a question**. The server asks Gemini for one free-text question grounded on the catalog note. The expected answer stays on the server. Submit a few sentences and **Submit answer** grades it through `POST /api/socratic`. The score (0–5) updates the review deck. Pass is 4 or 5.

Both generation and grading use `@google/genai` on the server. This app does not use the Vercel AI SDK. The API key is never sent to the browser.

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

The webcam stays off until **Turn camera on** in the thumbnail. Mouse and voice work with no camera, and the hand-tracking script, wasm, and model are not downloaded until the camera is on. The thumbnail says “Loading hand tracking…” while those files arrive. Localhost is a secure context, so Chrome and Firefox can allow the camera without HTTPS. Another host needs HTTPS.

If permission is denied, or the hand model fails to load, use the mouse: drag to orbit, scroll to zoom, click to select, and use the layer HUD to peel. **Try camera again** retries `getUserMedia`.

## Gemini

Explanations and Socratic grading use `@google/genai` on the server only (not the Vercel AI SDK). The default model is `gemini-2.5-flash`. Set `GEMINI_MODEL` in `.env.local` to override it.

```bash
GEMINI_API_KEY=your-key
GEMINI_MODEL=gemini-2.5-flash
```

Put the key in `.env.local`. Do not use a `VITE_` prefix. The Vite plugin in `server/explain-plugin.ts` reads the key for `npm run dev` and `npm run preview`.

- `POST /api/explain` streams a study or case explanation. The browser sends the catalog name, catalog note, your notes, and a vignette when you are in a case or comparison.
- `POST /api/socratic` with `{ "action": "ask", "name", "note" }` returns a question id. `{ "action": "grade", "id", "answer" }` returns a score and feedback. The rubric never leaves the server.

Select a structure and click **Explain**, or open Socratic and click **Ask a question**. Selecting a part does not call the API.

If the key is missing, the panel shows that `GEMINI_API_KEY` is not set. Restart the dev server after changing `.env.local`. `.env.local` is gitignored.

## Voice

Hold the small mic on the control bar to talk. Speech goes to the Gemini Live API as 16 kHz PCM and the reply is spoken audio, with a caption under the bar. The browser does not use `SpeechRecognition` or `speechSynthesis`.

`POST /api/live-token` mints a one-use ephemeral token with the server key and the native-audio model `gemini-3.8-live`. The key never goes to the browser. If the microphone is missing or blocked, a one-line text box takes the same turn.

Hold the thumb and pinky out to talk without the button. Point at the model and say “dissect this”; the finger wins over the current selection for about a second and a half after you put the hand down. One hand can point while the other holds the sign.

Restart the dev server after adding `GEMINI_API_KEY`. Without the key the caption says it is not set. Typed commands that the bench already understands, such as “dissect the heart”, “go deeper”, “what’s this”, and “put it back”, still run. The model says so when a part has no mesh. When a tool runs, Gemini is told to speak its short narration, and that line is also the caption.

The explain prompt asks for location, function, brief clinical relevance, and neighboring structures, in an educational tone grounded on the catalog name and note.

## 3D models

Schematic pack files (`public/models/schematic-*.glb`) are original teaching diagrams, not clinical scans. They are dedicated to the public domain under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). They are not derived from BodyParts3D, Z-Anatomy, or other anatomy libraries. Mesh names match the pack catalogs. Regenerate with `npm run model`. See `public/models/SOURCE.txt`.

The full-body view loads a reference skeleton from `/models/skeleton.glb` (Open3Dmodel, CC BY-SA 4.0, based on Z-Anatomy and BodyParts3D). It is centered, scaled to 1.8 units, and stands on y = 0. Full body opens on the Bone layer so that mesh is visible. Draco decoding uses `/draco/`. If that file fails to load, a toast appears and the schematic mannequin stays usable.

Full body, Upper limb, Lower limb, Skull, Heart, and Neuro lazy-load higher-definition meshes from `public/models/hd/`. Upper limb, lower limb, skull, and the full-body muscles come from Open3Dmodel. Heart, brain, and the full-body organs come from BodyParts3D. Female pelvic organs come from the Human Reference Atlas united female set and are shown with the Male/Female control. **Crisp** uses the full mesh and a higher pixel ratio. **Fast** uses a simplified LOD where one exists, and a lower pixel ratio otherwise. Refresh the Open3Dmodel files with `npm run models:hd`. Credits are in the header, `ATTRIBUTIONS.md`, `docs/anatomy-models-research.md`, and `public/models/manifest.json`.
