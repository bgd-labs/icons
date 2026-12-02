import { useSyncExternalStore } from 'react'

/**
 * Hash routing — works on static hosting with no server rewrite. No router
 * dependency: parse `location.hash` and notify subscribers on change.
 * `navigate(route, { replace: true })` lets keyboard grid navigation move the
 * selection without stacking a history entry per arrow press.
 */
export type Route =
  | { name: 'gallery' }
  | { name: 'icon'; type: string; id: string }
  | { name: 'docs' }

export function parseHash(hash: string): Route {
  const path = hash.replace(/^#\/?/, '').split('?')[0]
  const parts = path.split('/').filter(Boolean)

  if (parts[0] === 'icon' && parts[1] && parts[2]) {
    try {
      return { name: 'icon', type: parts[1], id: decodeURIComponent(parts[2]) }
    } catch {
      return { name: 'gallery' }
    }
  }
  if (parts[0] === 'docs') return { name: 'docs' }
  return { name: 'gallery' }
}

export function href(route: Route): string {
  switch (route.name) {
    case 'gallery':
      return '#/'
    case 'icon':
      return `#/icon/${route.type}/${encodeURIComponent(route.id)}`
    case 'docs':
      return '#/docs'
  }
}

const listeners = new Set<() => void>()
let current = typeof window === 'undefined' ? '' : window.location.hash
let cached: Route = parseHash(current)
// True while the current route came from a keyboard step through the grid.
// The stage reads it to skip the draft-in animation, which should play when
// someone picks an icon, not on every arrow press.
let instant = false

function emit() {
  const next = window.location.hash
  if (next === current) return
  current = next
  cached = parseHash(next)
  listeners.forEach((l) => l())
}

if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => {
    instant = false
    emit()
  })
}

export const isInstantNavigation = () => instant

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function navigate(
  route: Route,
  { replace = false, instant: quiet = false } = {},
) {
  const target = href(route)
  if (replace) {
    history.replaceState(history.state, '', target)
    instant = quiet
    emit()
  } else {
    window.location.hash = target
  }
}

export function useRoute(): Route {
  return useSyncExternalStore(
    subscribe,
    () => cached,
    () => cached,
  )
}
