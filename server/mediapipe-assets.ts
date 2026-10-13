import path from 'node:path'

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
