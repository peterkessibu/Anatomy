import assert from 'node:assert/strict'
import path from 'node:path'
import test from 'node:test'
import { mediapipeContentType, mediapipeEncoding, MEDIAPIPE_CACHE_CONTROL, resolveMediapipeFile } from './mediapipe-assets.ts'

test('wasm and the hand model use compressible content types', () => {
  assert.equal(mediapipeContentType('wasm'), 'application/wasm')
  assert.equal(mediapipeContentType('task'), 'text/plain')
  assert.equal(MEDIAPIPE_CACHE_CONTROL.includes('public'), true)
  assert.equal(MEDIAPIPE_CACHE_CONTROL.includes('max-age='), true)
})

test('brotli wins when the client accepts it, otherwise gzip', () => {
  assert.equal(mediapipeEncoding('gzip, deflate, br'), 'br')
  assert.equal(mediapipeEncoding('gzip, deflate'), 'gzip')
  assert.equal(mediapipeEncoding(undefined), null)
})

test('only mediapipe wasm and model paths resolve, and they stay in the folder', () => {
  const root = path.resolve('/tmp/anatomy-public')
  const wasm = resolveMediapipeFile(root, '/mediapipe/vision_wasm_internal.wasm')
  const model = resolveMediapipeFile(root, '/mediapipe/hand_landmarker.task?cache=1')
  assert.equal(wasm?.kind, 'wasm')
  assert.equal(wasm?.file, path.join(root, 'mediapipe', 'vision_wasm_internal.wasm'))
  assert.equal(model?.kind, 'task')
  assert.equal(resolveMediapipeFile(root, '/mediapipe/vision_wasm_internal.js'), null)
  assert.equal(resolveMediapipeFile(root, '/models/hand.task'), null)
  assert.equal(resolveMediapipeFile(root, '/mediapipe/%2e%2e/%2e%2e/etc/passwd.task'), null)
})
