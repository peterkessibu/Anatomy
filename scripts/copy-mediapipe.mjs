import { copyFileSync, mkdirSync, existsSync, createWriteStream } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { Readable } from 'node:stream'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const source = resolve(root, 'node_modules/@mediapipe/tasks-vision/wasm')
const dest = resolve(root, 'public/mediapipe')
mkdirSync(dest, { recursive: true })

const files = [
  'vision_wasm_internal.js',
  'vision_wasm_internal.wasm',
  'vision_wasm_module_internal.js',
  'vision_wasm_module_internal.wasm',
  'vision_wasm_nosimd_internal.js',
  'vision_wasm_nosimd_internal.wasm',
]

for (const file of files) {
  copyFileSync(resolve(source, file), resolve(dest, file))
}

const modelPath = resolve(dest, 'hand_landmarker.task')
if (!existsSync(modelPath)) {
  const url =
    'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'
  const response = await fetch(url)
  if (!response.ok || !response.body) {
    throw new Error(`Failed to download hand landmarker (${response.status})`)
  }
  await pipeline(Readable.fromWeb(response.body), createWriteStream(modelPath))
}

console.log(`MediaPipe assets ready in ${dest}`)
