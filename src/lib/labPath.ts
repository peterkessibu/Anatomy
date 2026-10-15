export const LAB_PATH = '/lab'
const PATH_EVENT = 'anatomy-lab-path'

export function isLabPath(pathname: string): boolean {
  return pathname === LAB_PATH || pathname.startsWith(`${LAB_PATH}/`)
}

export function currentLabPath(): boolean {
  if (typeof window === 'undefined') return false
  return isLabPath(window.location.pathname)
}

export function openLab(): void {
  if (typeof window === 'undefined') return
  if (!isLabPath(window.location.pathname)) {
    window.history.pushState({}, '', LAB_PATH)
  }
  window.dispatchEvent(new Event(PATH_EVENT))
}

export function subscribeLabPath(onChange: () => void): () => void {
  window.addEventListener('popstate', onChange)
  window.addEventListener(PATH_EVENT, onChange)
  return () => {
    window.removeEventListener('popstate', onChange)
    window.removeEventListener(PATH_EVENT, onChange)
  }
}
