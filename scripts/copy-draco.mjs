import { copyFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const source = resolve(root, 'node_modules/three/examples/jsm/libs/draco/gltf')
const dest = resolve(root, 'public/draco')
mkdirSync(dest, { recursive: true })

const files = ['draco_decoder.js', 'draco_decoder.wasm', 'draco_wasm_wrapper.js']
for (const file of files) {
  copyFileSync(resolve(source, file), resolve(dest, file))
}

console.log(`Draco decoder ready in ${dest}`)
