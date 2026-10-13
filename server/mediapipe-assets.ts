import { createReadStream, existsSync, statSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import path from 'node:path'
import { brotliCompressSync, constants, gzipSync } from 'node:zlib'
import type { Connect, Plugin } from 'vite'

export const MEDIAPIPE_CACHE_CONTROL = 'public, max-age=31536000'

export type MediapipeKind = 'wasm' | 'task'

export function mediapipeKind(pathname: string): MediapipeKind | null {
  if (pathname.endsWith('.wasm')) return 'wasm'
  if (pathname.endsWith('.task')) return 'task'
  return null
}

// application/wasm is on Vercel's compression allowlist and is what instantiateStreaming requires.
// The .task model is binary, but application/octet-stream is not compressed by Vite or Vercel.
// text/plain is on both allowlists; the loader reads the body as bytes.
export function mediapipeContentType(kind: MediapipeKind): string {
  return kind === 'wasm' ? 'application/wasm' : 'text/plain'
}

export function mediapipeEncoding(accept: string | string[] | undefined): 'br' | 'gzip' | null {
  const header = Array.isArray(accept) ? accept.join(',') : (accept ?? '')
  if (/\bbr\b/.test(header)) return 'br'
  if (/\bgzip\b/.test(header)) return 'gzip'
  return null
}

export function resolveMediapipeFile(root: string, url: string | undefined): { file: string; kind: MediapipeKind } | null {
  if (!url) return null
  let pathname = url.split('?')[0] ?? ''
  try {
    pathname = decodeURIComponent(pathname)
  } catch {
    return null
  }
  if (!pathname.startsWith('/mediapipe/')) return null
  const kind = mediapipeKind(pathname)
  if (!kind) return null
  const base = path.resolve(root, 'mediapipe')
  const file = path.resolve(root, pathname.replace(/^\/+/, ''))
  if (file !== base && !file.startsWith(base + path.sep)) return null
  return { file, kind }
}

const compressed = new Map<string, Buffer>()

function encode(raw: Buffer, encoding: 'br' | 'gzip'): Buffer {
  if (encoding === 'br') {
    return brotliCompressSync(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } })
  }
  return gzipSync(raw, { level: 9 })
}

async function encodedBody(file: string, encoding: 'br' | 'gzip'): Promise<Buffer> {
  const key = `${encoding}:${statSync(file).mtimeMs}:${file}`
  const hit = compressed.get(key)
  if (hit) return hit
  const body = encode(await readFile(file), encoding)
  compressed.set(key, body)
  return body
}

export async function serveMediapipe(
  root: string,
  req: IncomingMessage,
  res: ServerResponse,
  next: Connect.NextFunction,
): Promise<void> {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    next()
    return
  }
  const resolved = resolveMediapipeFile(root, req.url)
  if (!resolved || !existsSync(resolved.file)) {
    next()
    return
  }
  try {
    const encoding = mediapipeEncoding(req.headers['accept-encoding'])
    res.setHeader('Content-Type', mediapipeContentType(resolved.kind))
    res.setHeader('Cache-Control', MEDIAPIPE_CACHE_CONTROL)
    res.setHeader('Vary', 'Accept-Encoding')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    if (!encoding) {
      res.setHeader('Content-Length', statSync(resolved.file).size)
      if (req.method === 'HEAD') {
        res.end()
        return
      }
      createReadStream(resolved.file).pipe(res)
      return
    }
    const body = await encodedBody(resolved.file, encoding)
    res.setHeader('Content-Encoding', encoding)
    res.setHeader('Content-Length', body.length)
    res.end(req.method === 'HEAD' ? undefined : body)
  } catch (error) {
    next(error)
  }
}

export function mediapipeAssetsPlugin(): Plugin {
  const attach = (root: string) => {
    return (req: IncomingMessage, res: ServerResponse, next: Connect.NextFunction) => {
      void serveMediapipe(root, req, res, next)
    }
  }
  return {
    name: 'mediapipe-assets',
    configureServer(server) {
      server.middlewares.use(attach(server.config.publicDir))
    },
    configurePreviewServer(server) {
      const root = path.resolve(server.config.root, server.config.build.outDir)
      server.middlewares.use(attach(root))
    },
  }
}
