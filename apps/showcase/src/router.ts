import { useSyncExternalStore } from 'react'

/**
 * Hash routing: works on static hosting with no server rewrite. No router
 * dependency, just `location.hash` and a `hashchange` subscription.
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

export function navigate(route: Route) {
  window.location.hash = href(route)
}

const listeners = new Set<() => void>()
let cached: Route = parseHash(
  typeof window === 'undefined' ? '' : window.location.hash,
)

if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => {
    cached = parseHash(window.location.hash)
    listeners.forEach((l) => l())
  })
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useRoute(): Route {
  return useSyncExternalStore(
    subscribe,
    () => cached,
    () => cached,
  )
}
