# Anatomy Lab

Anatomy Lab is a 3D anatomy study bench for medical students that runs in the browser. You can orbit a model of the body, peel it layer by layer, explode it apart, and ask about any part. You can drive it with a mouse, with hand gestures picked up by your webcam, or by talking to **Mambo**, the lab's voice tutor.

- **3D models** of the full body, upper limb, lower limb, heart and vessels, skull, and brain.
- **Dissection layers** (Skin → Fascia → Muscle → Bone) and an explode slider.
- **Hand gestures.** Tracking runs on your device with MediaPipe, and no video leaves the browser.
- **Voice tutor.** Talk hands-free and Mambo moves the model and answers out loud. Each account gets 5 free minutes, then can use its own Deepgram key (never saved).
- **Explain and Ask Mambo.** An LLM explains the selected part, grounded in the catalog note.
- **Body sections** (Thorax, Abdomen, Pelvis) cut from the full-body model.
- **Accounts** with Convex Auth (email and password).
- **Light and dark themes.**

The mouse and keyboard work everywhere. The camera, voice, and AI features are optional add-ons.

---

## Contents

- [Quick start](#quick-start)
- [Keys and environment variables](#keys-and-environment-variables)
- [How it works](#how-it-works)
- [Using the lab](#using-the-lab)
- [Hand gestures](#hand-gestures)
- [Voice](#voice)
- [Explain and Ask Mambo](#explain-and-ask-mambo)
- [3D models](#3d-models)
- [Scripts](#scripts)
- [Project layout](#project-layout)
- [Deploying](#deploying)
- [Contributing](#contributing)
- [Licenses](#licenses)

---

## Quick start

You need **Node.js 22.6 or newer** (the tests use `--experimental-strip-types`) and npm.

```bash
git clone https://github.com/peterkessibu/Anatomy.git
cd Anatomy
npm install
cp .env.example .env.local
npm run dev
```

Open <http://localhost:4317>. The dev server always uses port 4317. If you see *Port 4317 is already in use*, another dev server is still running, so stop it first.

`npm install` copies the MediaPipe wasm files and downloads the hand-tracking model into `public/mediapipe/`. `npm run dev` also copies the Draco decoder into `public/draco/`. Both folders are gitignored.

**With no keys at all**, the lab still opens with no sign-in, and you can use the mouse, layers, explode, and gestures. Explain, Ask Mambo, and voice show a "not set" message until you add their keys.

### Full setup with accounts (Convex)

```bash
# Terminal 1: creates a Convex dev deployment and writes VITE_CONVEX_URL to .env.local
npx convex dev

# Once: sets JWT_PRIVATE_KEY, JWKS and SITE_URL on the dev deployment
npx @convex-dev/auth --web-server-url http://localhost:4317

# Server keys for the AI features live on Convex
npx convex env set TOGETHER_API_KEY <your-together-key>
npx convex env set DEEPGRAM_API_KEY <your-deepgram-key>

# Terminal 2
npm run dev
```

This repo already has a `convex/` folder, so skip `npm create convex`. For step-by-step instructions, including Vercel, see [docs/convex-setup.md](docs/convex-setup.md).

---

## Keys and environment variables

API keys stay on the server. **Never prefix a secret with `VITE_`**, because Vite puts every `VITE_` variable in the browser bundle.

Where a key lives depends on how you run the app:

- **With Convex** (`VITE_CONVEX_URL` set): Explain, Ask Mambo, and voice tokens run on Convex, so set their keys with `npx convex env set` (add `--prod` for production).
- **Local only** (no `VITE_CONVEX_URL`): the Vite dev server handles those routes and reads the keys from `.env.local`.

| Variable | Required for | Where to set it | Where to get it |
| --- | --- | --- | --- |
| `VITE_CONVEX_URL` | Accounts, synced profiles, and the AI routes on Convex | `.env.local` (written by `npx convex dev`). Not a secret | [Convex dashboard](https://dashboard.convex.dev) |
| `TOGETHER_API_KEY` | Explain, Ask Mambo, Socratic grading | Convex env, and `.env.local` for local-only mode | [Together AI](https://api.together.ai/settings/api-keys) |
| `DEEPGRAM_API_KEY` | Voice tutor | Convex env, and `.env.local` for local-only mode | [Deepgram console](https://console.deepgram.com). The key needs the **Member** role or higher |
| `JWT_PRIVATE_KEY`, `JWKS` | Convex Auth sessions | Convex env (set by `npx @convex-dev/auth`) | Generated for you |
| `SITE_URL` | Convex Auth redirects | Convex env. `http://localhost:4317` locally, your domain in production | — |
| `CONVEX_DEPLOY_KEY` | Deploying from CI or Vercel | Vercel project env | Convex dashboard → production deploy key |

Here is what each feature needs:

| Feature | Needs |
| --- | --- |
| 3D models, layers, explode, mouse, keyboard | Nothing |
| Hand gestures | A webcam, and HTTPS on any host other than localhost |
| Accounts and synced profiles | Convex (`VITE_CONVEX_URL` and the auth keys) |
| Explain, Ask Mambo | `TOGETHER_API_KEY` |
| Voice tutor | `DEEPGRAM_API_KEY` and a microphone (you can type instead of speaking). 5 free minutes per account, then the user's own Deepgram key, entered in the app |

The chat model is fixed in code as `zai-org/GLM-5.3` (`DEFAULT_MODEL` in `server/together.ts`). To use a different Together model, change it there.

Restart `npm run dev` after you change `.env.local`. `.env.local` is gitignored, so don't commit it.

---

## How it works

```
                  Browser (React + three.js)
 ┌───────────────────────────────────────────────────────────┐
 │ Viewport (react-three-fiber)   HandTracker (MediaPipe)    │
 │   models, layers, explode        webcam → landmarks       │
 │          ▲                         → gestures.ts          │
 │          │ bridge (orbit/zoom/twist/select/…)             │
 │          └──────────────┬──────────────┐                  │
 │ VoiceMic ── WebSocket ──┼──────────────┼── Deepgram       │
 │   PCM audio up/down     │              │   Voice Agent    │
 │                         │              │                  │
 │ Explain / Ask Mambo ────┘   Convex client (auth, profile) │
 └────────────┬──────────────────────────────┬───────────────┘
              │ fetch + user token           │ queries / mutations / actions
              ▼                              ▼
     Convex HTTP actions             Convex functions + database
     /api/explain, /api/chat         profiles, auth, voice.createToken
              │                              │
              ▼                              ▼
         Together AI                    Deepgram (30-second token)
```

**Rendering.** [react-three-fiber](https://r3f.docs.pmnd.rs/) and drei render the GLB models. A pack (`src/lib/packs.ts`) is a catalog of structures, a model URL, and a camera frame. Mesh names match catalog ids, so clicking a mesh selects its catalog entry. Higher-detail meshes load lazily over the schematic base.

**One control surface.** The mouse, gestures, and voice all drive the scene through `src/lib/bridge.ts`, a small set of callbacks such as `orbit`, `zoom`, `twist`, `focus`, and `select`. The camera rig and model register these callbacks. That is why a voice command and a gesture can do exactly the same thing.

**Gestures.** `HandTracker.tsx` runs MediaPipe HandLandmarker on the webcam stream, entirely in the browser. `src/lib/gestures.ts` is a pure, unit-tested state machine. It takes landmarks in and returns one `GestureStep` per frame (orbit deltas, zoom, twist, one-shot commands). It smooths landmarks with a One Euro filter, scales distances by palm size, scores fingers from joint angles, and uses enter and exit thresholds, hold times, and cooldowns so poses don't flicker.

**Voice.** The browser asks Convex (`voice.createToken`) for a 30-second Deepgram token, which needs a signed-in user. It then opens a WebSocket straight to the [Deepgram Voice Agent](https://developers.deepgram.com/docs/voice-agent). Deepgram listens (`flux-general-en`), thinks (`gpt-4o-mini` with the lab's tools), and speaks (`aura-2-thalia-en`). Tool calls such as "peel to bone" or "focus the heart" run in the browser, and the results go back to the agent. The server key never reaches the browser.

**AI explanations.** Explain and Ask Mambo `POST` to Convex HTTP actions (`convex/ai.ts`) with the user's auth token. Those actions call [Together AI chat completions](https://docs.together.ai/reference/chat-completions-1) with plain `fetch` and stream the answer back. Prompts are grounded in the catalog name and note, and they take the user's role from their profile into account.

**Accounts.** [Convex Auth](https://labs.convex.dev/auth) handles email and password sign-in. The app sends no email and asks for no profile details. Profiles saved by earlier versions are still read from the `profiles` table, and their role still tailors Explain and voice.

**Body sections.** Thorax, Abdomen and Pelvis reuse the full-body scene, with its high-definition skeleton, muscles, organs, pleura and pericardium. Each part whose center lies inside the section's box is shown whole, and the rest leave render layer 0, so they're neither drawn nor picked (`src/anatomy/crop.ts`). Organs are never sliced open. The low-detail schematic copies yield to the HD meshes as in Full body. The boxes come from the full-body model's mesh bounds and are set in `src/lib/packs.ts`.

---

## Using the lab

Signed-out visitors see the landing page. **Get started** opens a sign-in form at `/lab` (email and password). The bench opens as soon as you're signed in. Without Convex, the bench opens straight away. **Hi, {name}** in the header signs you out.

### Packs

The pack bar under the title switches the catalog, the model, and the camera.

| Pack | What you see |
| --- | --- |
| Full body | Reference skeleton, muscles, organs, a spinal-cord approximation, a Male/Female pelvis, a Lymph layer, and skin |
| Thorax | A section of the full body: ribcage, sternum, heart, lungs, trachea, esophagus, pleura, and pericardium |
| Abdomen | A section of the full body: liver, stomach, spleen, pancreas, kidneys, and bowel |
| Pelvis | A section of the full body: pelvic bones, bladder, and the male or female pelvic organs |
| Upper limb | Shoulder girdle to wrist, with the brachial artery and median nerve |
| Lower limb | Hip to ankle, with quadriceps, gastrocnemius, femoral artery, and sciatic nerve |
| Heart & vessels | Chambers, valves, great vessels, and coronary trunks |
| Skull | Vault and facial bones, plus temporalis |
| Neuro | Cerebral gyri, cerebellum, brainstem, ventricles, corpus callosum, and optic nerves |

### Controls

| Control | What it does |
| --- | --- |
| Drag / scroll / click | Orbit / zoom / select |
| Layer HUD | Peel through **All → Skin → Fascia → Muscle → Bone** |
| Explode slider | Separate the structures |
| Reset view, or `R` | Reset the camera and the explode amount (the layer stays where it is) |
| Crisp / Fast | Full meshes at a high pixel ratio, or simplified meshes for slower machines |
| Zoom bar | Zoom precisely |
| Sun / moon button (header) | Switch between light and dark mode, including the stage's grid background. The choice is saved, and the first visit follows your system setting |
| **CC** button | Show or hide voice captions |

Your notes on each structure are saved in `localStorage` (`anatomy-lab.notes.v1`).

---

## Hand gestures

The lab turns the camera on when it opens and tracks up to two hands. A mirrored thumbnail at the top left draws the landmarks. Localhost counts as a secure context, so the camera works without HTTPS there. Any other host needs HTTPS.

The first steady open palm records your hand size (`anatomy-gesture-calibration`). The **?** button opens the full gesture list, a sensitivity slider, and an on/off switch for each gesture (`anatomy-gesture-settings`). A short chip names each action as it fires.

The hand on your right is the **main hand** and moves the model. The other is the **support hand** and gives one-shot commands. With only one hand in view, every gesture works on that hand.

**Main hand**

| Gesture | Result |
| --- | --- |
| Open palm, move | Orbit |
| Pinch (brief) | Select the part under the cursor |
| Pinch and drag | Zoom |
| Pinch and hold | Isolate the selected part |
| Spread fingers | Explode |
| Fist, brief hold | Reset camera and explode |
| Index point, flick down / up | Peel deeper / restore a layer |
| Index point, flick left / right | Previous / next structure |
| Index finger, draw circles | Spin the model (clockwise or counter-clockwise) |
| Palm push toward the camera | Move the camera back |

**Support hand**

| Gesture | Result |
| --- | --- |
| Peace | Toggle labels |
| Three fingers | Next pack |
| OK sign | Show or hide details |
| Thumbs up | Focus the camera on the selected part |
| Thumbs down | Isolate, or show all again |
| Index point | Aim at a part so voice can say "this" |
| Thumb and pinky | Voice on or off |

**Both hands**

| Gesture | Result |
| --- | --- |
| Pinch with both, move apart or together | Zoom |
| Both open, turn like a wheel | Rotate |
| Both open, pull apart or push together | Explode or close |

If the camera is blocked or the model fails to load, the mouse still works. **Try camera again** retries.

---

## Voice

Tap the mic on the control bar to start talking, and tap it again to stop. Say what you want, for example "dissect the heart", "peel to bone", or "zoom in". The bench acts and Mambo confirms out loud. Ask about a part ("what does this do?", "what's it next to?") and Mambo shows it and explains. You can talk over Mambo to cut it off. If you rest the pointer on a part, Mambo offers to explain it.

Captions show the last thing you said and Mambo's reply. **CC** hides them. If the microphone is missing or blocked, a text box sends the same turn instead. Basic commands such as "dissect the heart", "go deeper", and "put it back" still work without a key.

The models are set in `src/lib/voiceModel.ts`, and the tools and system prompt are in `src/lib/voiceTools.ts`.

---

### Free voice minutes and your own keys

Each account gets **5 minutes of free voice time** on the project's Deepgram key. Right after sign-up, a welcome screen announces the award with a **Claim 5 minutes** button. Once claimed it shows **Claimed** and opens the lab after 7 seconds (or **Enter now**). It appears once per account; accounts that have already used voice skip it. Typed Ask Mambo chat and Explain stay free. A timer next to the mic shows how much voice time is left.

- **How it's counted:** Convex stores used seconds per account (`voiceUsage` table) and measures them on the **server clock**. The browser reports every 15 seconds while a session runs, and each report counts at most 20 seconds. When the time is up, the session stops and Convex refuses new voice tokens.
- **Bring your own keys:** the **settings gear** in the header opens a dropdown with key fields for:
  - a **Deepgram key**, to keep talking. It goes straight from the browser to Deepgram over the voice socket and never reaches our server. With it, voice is unlimited and the timer disappears. A session already running on the free minutes reconnects on your key.
  - a **Together key** (optional), to run Explain and Ask Mambo on your own account. It's sent with each request in an `X-Together-Key` header and used only for that request.
- **Keys are not saved.** They live in the tab's memory only: no localStorage, no database, no logs. Reloading the page forgets them.
- **Where it shows:** a countdown in the header (`4:12 voice left`) ticks every second while you talk. It turns gold at one minute and red at zero, and clicking it opens Settings. It's hidden once you add your own Deepgram key.
- **Settings:** the free allowance is `FREE_VOICE_SECONDS` in `convex/voice.ts`. Local-only mode (no Convex) has no limit.

> **Running your own copy and want unlimited voice for everyone?** Open [docs/remove-voice-limit.md](docs/remove-voice-limit.md), copy the prompt, and paste it into your AI coding agent (Claude Code, Cursor, Copilot, …) at the repo root. It removes the timer, the welcome screen, and the quota, and checks its own work. All voice then bills to your `DEEPGRAM_API_KEY`.

## Explain and Ask Mambo

Select a structure and click **Explain** for a streamed explanation covering location, function, clinical relevance, and neighbors. **Ask Mambo** opens a chat panel for follow-up questions. Selecting a part never calls the API on its own.

| Route | Runs on | Purpose |
| --- | --- | --- |
| `POST /api/explain` | Convex HTTP action, or the Vite dev server in local-only mode | Stream an explanation of a structure |
| `POST /api/chat` | Convex HTTP action, or the Vite dev server in local-only mode | Ask Mambo chat |
| `POST /api/socratic` | Vite dev server | Ask a question and grade the answer (the rubric stays on the server). No screen uses it at the moment |
| `POST /api/voice-token` | Vite dev server, local-only mode | Deepgram token when Convex is not configured |

---

## 3D models

- **Schematic packs** (`public/models/schematic-*.glb`) are original teaching diagrams, not clinical scans, dedicated to the public domain under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Regenerate them with `npm run model`. See `public/models/SOURCE.txt`.
- **Reference skeleton** (`public/models/skeleton.glb`) is Draco-compressed and decoded from `/draco/`.
- **High-detail meshes** (`public/models/hd/`) load lazily per pack. Refresh them with `npm run models:hd`. Their sources and licenses are in [ATTRIBUTIONS.md](ATTRIBUTIONS.md), which the app links to as **Licenses**.

---

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Copy the MediaPipe and Draco assets, then start Vite on port 4317 |
| `npm run convex:dev` | Run `convex dev` (sync functions and watch) |
| `npm run build` | Regenerate the schematic GLBs, typecheck, and bundle |
| `npm run preview` | Serve the build on port 4317 with the same `/api/*` routes |
| `npm test` | Node unit tests (gestures, voice, PCM, profiles, …) plus Vitest (Convex functions) |
| `npm run model` | Rebuild the schematic GLB packs |
| `npm run models:hd` | Prepare the high-detail meshes |
| `npm run mediapipe` | Re-copy the MediaPipe wasm and model |

---

## Project layout

```
convex/            Backend: schema, auth, profiles, AI HTTP actions, voice token
  ai.ts            /api/explain and /api/chat (Together AI)
  voice.ts         voice.createToken (Deepgram)
  auth.ts          Convex Auth (email and password)
  http.ts          HTTP routes
server/            Vite plugin for local-only mode: explain, chat, socratic, voice token
scripts/           Asset pipelines: GLB builders, MediaPipe/Draco copy, HD prep
public/models/     Schematic packs, skeleton, HD meshes
src/
  App.tsx          The lab: header, stage, panels, controls
  components/      Viewport, CameraRig, HandTracker, VoiceMic, ChatPanel, LayerHud, …
  anatomy/         Model loaders (skeleton, HD regions, picking, lighting)
  lib/             Gestures, voice session, packs, layers, theme, profile, bridge
  data/            Pack catalogs (JSON)
docs/              Convex setup and research notes
```

---

## Deploying

The app is built for Vercel and Convex:

1. Create a production deployment in the Convex dashboard and copy its **deploy key**.
2. In Vercel, set `CONVEX_DEPLOY_KEY` and use the build command
   `npx convex deploy --cmd 'npm run build'`.
3. Set the production keys on Convex:
   ```bash
   npx convex env set SITE_URL https://your-domain --prod
   npx convex env set TOGETHER_API_KEY <key> --prod
   npx convex env set DEEPGRAM_API_KEY <key> --prod
   ```
   Then generate production auth keys (`JWT_PRIVATE_KEY`, `JWKS`) as described in [docs/convex-setup.md](docs/convex-setup.md).
4. Serve the site over HTTPS so the camera and microphone work.

---

## Contributing

Issues and pull requests are welcome.

- Run `npm test` and `npm run build` before opening a PR.
- Gesture logic lives in `src/lib/gestures.ts` and is fully unit-tested, so add a test in `gestures.test.ts` for any new gesture.
- Before you change anything in `convex/`, read `convex/_generated/ai/guidelines.md`.
- Keep secrets out of git and out of `VITE_` variables.

---

## Licenses

- Schematic models: CC0 1.0 (see above).
- High-detail models and third-party assets: see [ATTRIBUTIONS.md](ATTRIBUTIONS.md).
- Source code: no license file has been added yet. Until one is, the default copyright applies.
