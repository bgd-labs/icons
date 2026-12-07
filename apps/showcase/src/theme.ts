import { useCallback, useSyncExternalStore } from 'react'
import { useMediaQuery } from './media'

/**
 * Light / dark / follow the OS. The resolved choice lives
 * on `<html data-theme>` so the CSS tokens swap in one place; an inline script
 * in index.html applies it before first paint so there is no flash.
 */
export type ThemePref = 'system' | 'light' | 'dark'
export type Theme = 'light' | 'dark'

const KEY = 'bgd-icons-theme'
const listeners = new Set<() => void>()

function read(): ThemePref {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'light' || v === 'dark' ? v : 'system'
  } catch {
    return 'system'
  }
}

let pref: ThemePref = typeof window === 'undefined' ? 'system' : read()
if (pref !== 'system') syncThemeColor(pref)

function store(next: ThemePref) {
  pref = next
  try {
    if (next === 'system') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, next)
  } catch {
    /* storage blocked: the choice still applies for this visit */
  }
  const root = document.documentElement
  // Swap every colour in one frame: without this, elements with a colour
  // transition (cards, the search bar) lag behind the page for a moment.
  root.classList.add('theme-switching')
  if (next === 'system') root.removeAttribute('data-theme')
  else root.setAttribute('data-theme', next)
  syncThemeColor(next)
  listeners.forEach((l) => l())
  void root.offsetHeight
  requestAnimationFrame(() => root.classList.remove('theme-switching'))
}

// The browser toolbar colour comes from two media-gated <meta> tags. Point
// both at the chosen theme's colour, or restore them to follow the OS.
function syncThemeColor(next: ThemePref) {
  const metas = document.querySelectorAll<HTMLMetaElement>(
    'meta[name="theme-color"]',
  )
  const byScheme: Record<string, string> = {}
  for (const m of metas) {
    m.dataset.media ??= m.media
    const scheme = m.dataset.media.includes('dark') ? 'dark' : 'light'
    m.dataset.color ??= m.content
    byScheme[scheme] = m.dataset.color
  }
  for (const m of metas) {
    if (next === 'system') {
      m.media = m.dataset.media ?? ''
      m.content = m.dataset.color ?? m.content
    } else {
      m.media = 'all'
      m.content = byScheme[next] ?? m.content
    }
  }
}

/**
 * The theme on screen, and a toggle that always flips it. Picking the theme
 * the OS already asks for clears the override, so the page goes back to
 * following the OS.
 */
export function useTheme() {
  const stored = useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => pref,
    () => pref,
  )
  const osDark = useMediaQuery('(prefers-color-scheme: dark)')
  const os: Theme = osDark ? 'dark' : 'light'
  const theme: Theme = stored === 'system' ? os : stored
  const toggle = useCallback(() => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark'
    store(next === os ? 'system' : next)
  }, [theme, os])
  return { theme, toggle }
}
