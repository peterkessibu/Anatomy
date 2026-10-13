import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { createServer, request } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { gunzipSync, brotliDecompressSync } from 'node:zlib'
import { mediapipeContentType, mediapipeEncoding, MEDIAPIPE_CACHE_CONTROL, resolveMediapipeFile, serveMediapipe } from './mediapipe-assets.ts'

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

function fetchAsset(port: number, urlPath: string, accept: string) {
  return new Promise<{ status: number; headers: Record<string, string | string[] | undefined>; body: Buffer }>((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port, path: urlPath, headers: { 'accept-encoding': accept } }, (res) => {
      const chunks: Buffer[] = []
      res.on('data', (chunk: Buffer) => chunks.push(chunk))
      res.on('end', () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body: Buffer.concat(chunks) }))
    })
    req.on('error', reject)
    req.end()
  })
}

test('wasm and the model are sent compressed and cached', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'mediapipe-'))
  const wasm = Buffer.from('wasm-bytes-'.repeat(400))
  const model = Buffer.from('task-bytes-'.repeat(400))
  await mkdir(path.join(root, 'mediapipe'))
  await writeFile(path.join(root, 'mediapipe', 'vision_wasm_internal.wasm'), wasm)
  await writeFile(path.join(root, 'mediapipe', 'hand_landmarker.task'), model)
  const server = createServer((req, res) => {
    void serveMediapipe(root, req, res, () => {
      res.statusCode = 404
      res.end()
    })
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()))
  try {
    const port = (server.address() as AddressInfo).port
    const gzipped = await fetchAsset(port, '/mediapipe/vision_wasm_internal.wasm', 'gzip')
    assert.equal(gzipped.status, 200)
    assert.equal(gzipped.headers['content-type'], 'application/wasm')
    assert.equal(gzipped.headers['content-encoding'], 'gzip')
    assert.match(String(gzipped.headers['cache-control']), /public/)
    assert.equal(gunzipSync(gzipped.body).equals(wasm), true)
    assert.equal(gzipped.body.length < wasm.length, true)

    const brotli = await fetchAsset(port, '/mediapipe/hand_landmarker.task', 'gzip, deflate, br')
    assert.equal(brotli.headers['content-type'], 'text/plain')
    assert.equal(brotli.headers['content-encoding'], 'br')
    assert.equal(brotliDecompressSync(brotli.body).equals(model), true)
    assert.equal(brotli.body.length < model.length, true)

    const other = await fetchAsset(port, '/mediapipe/vision_wasm_internal.js', 'gzip')
    assert.equal(other.status, 404)
  } finally {
    server.close()
    await rm(root, { recursive: true, force: true })
  }
})
