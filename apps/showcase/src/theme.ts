import { useCallback, useSyncExternalStore } from 'react'

/**
 * Paper (light) / cyanotype (dark) / follow the OS. The resolved choice lives
 * on `<html data-theme>` so the CSS tokens swap in one place; an inline script
 * in index.html applies it before first paint so there is no flash.
 */
export type ThemePref = 'system' | 'light' | 'dark'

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

function apply(p: ThemePref) {
  const root = document.documentElement
  if (p === 'system') root.removeAttribute('data-theme')
  else root.setAttribute('data-theme', p)
}

export function useTheme() {
  const value = useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => pref,
    () => pref,
  )
  const set = useCallback((next: ThemePref) => {
    pref = next
    try {
      if (next === 'system') localStorage.removeItem(KEY)
      else localStorage.setItem(KEY, next)
    } catch {
      /* storage blocked: the choice still applies for this visit */
    }
    apply(next)
    listeners.forEach((l) => l())
  }, [])
  return [value, set] as const
}
