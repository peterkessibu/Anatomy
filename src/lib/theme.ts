import { useEffect, useState } from 'react'

export type Theme = 'dark' | 'light'

const THEME_KEY = 'anatomy-theme'

function initialTheme(): Theme {
  try {
    const saved = window.localStorage.getItem(THEME_KEY)
    if (saved === 'dark' || saved === 'light') return saved
  } catch {
    // Storage blocked; fall back to the system setting.
  }
  return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
}

/** The lab's color theme. Starts from the saved choice, else the system setting. */
export function useTheme(): [Theme, () => void] {
  const [theme, setTheme] = useState<Theme>(initialTheme)
  useEffect(() => {
    try {
      window.localStorage.setItem(THEME_KEY, theme)
    } catch {
      // The choice lasts for this visit only.
    }
  }, [theme])
  const toggle = () => setTheme((current) => (current === 'dark' ? 'light' : 'dark'))
  return [theme, toggle]
}

/** Colors for the 3D scene, which CSS cannot reach. */
export const SCENE_COLORS: Record<Theme, { background: string; cell: string; section: string; floor: string; ground: string }> = {
  dark: { background: '#10161d', cell: '#243140', section: '#314556', floor: '#1a242e', ground: '#241910' },
  light: { background: '#e9eef2', cell: '#c9d4dc', section: '#aebcc7', floor: '#dde4ea', ground: '#8a7f74' },
}
