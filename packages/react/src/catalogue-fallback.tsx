import { useEffect, useId, useMemo, useState } from 'react'
import type { ReactNode, SVGProps } from 'react'
import { parseCatalogue } from '@bgd-labs/icons/catalogue'
import type { Catalogue } from '@bgd-labs/icons/catalogue'
import {
  DEFAULT_CATALOGUE_BASE_URL,
  pinnedCatalogueBaseUrl,
} from './generated/catalogue-url'
import { useIconConfig } from './icon-provider'
import { svgTextToReact } from './svg-to-react'
import type { SvgReactContent } from './svg-to-react'
import type { IconType } from './types'

// Module-level SVG cache, keyed by URL. null = negative cache (tried & failed).
// `content` memoises the converted React description so repeated mounts of
// the same fallback icon reuse one sanitize/parse pass instead of re-running
// it per instance. React elements are immutable, so sharing one
// SvgReactContent across many component instances is safe — but ONLY for
// id-free SVGs: converted content that defines resource ids carries one
// instance's id prefix and is never cached (see cachedContentFor).
interface CacheEntry {
  value: string | null
  ts: number
  content?: SvgReactContent
}

const svgCache = new Map<string, CacheEntry>()
const MAX_CACHE = 200
const NEGATIVE_CACHE_TTL_MS = 60_000
const FETCH_TIMEOUT_MS = 8_000

// Pure read — safe from the render phase (getCachedContent runs in a
// useMemo). An expired negative entry is reported as absent but NOT deleted
// here; fetchSvg purges it in event/effect context, and stragglers are
// bounded by FIFO eviction anyway.
function cacheEntry(url: string): CacheEntry | undefined {
  const entry = svgCache.get(url)
  if (entry === undefined) return undefined
  // Successful entries never expire (until FIFO eviction)
  if (entry.value !== null) return entry
  // Negative entries expire after TTL
  if (Date.now() - entry.ts > NEGATIVE_CACHE_TTL_MS) return undefined
  return entry
}

function cacheGet(url: string): string | null | undefined {
  const entry = cacheEntry(url)
  return entry === undefined ? undefined : entry.value
}

function cacheSet(url: string, value: string | null) {
  // Map preserves insertion order, so the first key is the oldest. Only a
  // NEW key grows the cache; overwriting an existing key (negative ->
  // positive) keeps its original position.
  if (!svgCache.has(url) && svgCache.size >= MAX_CACHE) {
    const oldest = svgCache.keys().next().value
    if (oldest !== undefined) svgCache.delete(oldest)
  }
  svgCache.set(url, { value, ts: Date.now() })
}

// Memoise the converted content on a positive cache entry. Only non-null
// conversions are stored (SSR returns null when DOMParser is missing — never
// cache that), and only when the SVG defines no resource ids: ids get the
// caller's per-instance prefix baked in, so that conversion belongs to one
// mount and each instance converts its own copy. Returns the converted
// content, or null when unconvertible.
function cachedContentFor(
  url: string,
  text: string,
  idPrefix: string,
): SvgReactContent | null {
  const entry = svgCache.get(url)
  if (entry && entry.content) return entry.content
  const content = svgTextToReact(text, idPrefix)
  if (content && entry && !content.hasIds) entry.content = content
  return content
}

// One network request per URL no matter how many components want it: a
// token list rendering 50 rows of the same unknown asset must not fire 50
// fetches. The shared request is never aborted by any single component —
// unmounted callers just ignore the settled value — and carries its own
// timeout instead of a caller signal.
const inFlight = new Map<string, Promise<string | null>>()

function fetchSvg(url: string): Promise<string | null> {
  const cached = cacheGet(url)
  if (cached !== undefined) return Promise.resolve(cached)
  // A live entry would have been returned above, so anything still stored
  // under this URL is an expired negative entry — purge it here (event/
  // effect context) so the refreshed entry re-enters FIFO order cleanly.
  svgCache.delete(url)

  let pending = inFlight.get(url)
  if (pending) return pending

  pending = (async () => {
    const ac = new AbortController()
    const timer = setTimeout(() => ac.abort(), FETCH_TIMEOUT_MS)
    try {
      const res = await fetch(url, { signal: ac.signal })
      if (!res.ok) {
        // A definitive miss (404 etc.) is negative-cached for the TTL.
        cacheSet(url, null)
        return null
      }
      const text = await res.text()
      cacheSet(url, text)
      return text
    } catch {
      // Timeouts and network errors are transient — do NOT negative-cache
      // them, so the next attempt (remount or TTL retry) reaches the
      // network again.
      return null
    } finally {
      clearTimeout(timer)
      inFlight.delete(url)
    }
  })()

  inFlight.set(url, pending)
  return pending
}

// One manifest per baseUrl for the whole page, shared by every mounted
// fallback. A failed load (network, non-2xx, unparseable, unknown format)
// backs off exponentially instead of refetching on every remount. Fallbacks
// that saw the failure wait in `waiters`; one shared timer retries while any
// of them is mounted, and a success wakes them all, so a page that loaded
// offline heals without remounting. A loaded catalogue is kept for the
// page's life, so a remount resolves and reads the SVG cache synchronously.
interface ManifestState {
  catalogue?: Catalogue
  pending?: Promise<Catalogue | null>
  failures: number
  retryAt: number
  retryTimer?: ReturnType<typeof setTimeout>
  waiters: Set<() => void>
}

const RETRY_BASE_MS = 30_000
const RETRY_MAX_MS = 10 * 60_000
const manifests = new Map<string, ManifestState>()

function manifestState(baseUrl: string): ManifestState {
  let state = manifests.get(baseUrl)
  if (!state) {
    state = { failures: 0, retryAt: 0, waiters: new Set() }
    manifests.set(baseUrl, state)
  }
  return state
}

async function fetchManifest(baseUrl: string): Promise<Catalogue | null> {
  const ac = new AbortController()
  const timer = setTimeout(() => ac.abort(), FETCH_TIMEOUT_MS)
  try {
    // The default URL is a semver range, which jsDelivr serves with a 7-day
    // browser max-age. `no-cache` revalidates it by ETag on each page load,
    // so a release reaches returning visitors within the CDN's edge TTL.
    const res = await fetch(`${baseUrl}/manifest.json`, {
      signal: ac.signal,
      cache: 'no-cache',
    })
    if (!res.ok) return null
    return parseCatalogue(await res.json())
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

function wakeWaiters(state: ManifestState) {
  const waiters = [...state.waiters]
  state.waiters.clear()
  for (const wake of waiters) wake()
}

// Time left in the backoff window. A window longer than the cap can only come
// from the wall clock stepping backwards, so it is dropped rather than obeyed.
function backoffRemaining(state: ManifestState): number {
  const left = state.retryAt - Date.now()
  if (left > RETRY_MAX_MS) state.retryAt = 0
  return left > 0 && left <= RETRY_MAX_MS ? left : 0
}

// One backoff window per baseUrl, shared by manifest and SVG failures. Many
// fallbacks failing on the same outage count once, not once each.
function noteFailure(state: ManifestState) {
  if (backoffRemaining(state) > 0) return
  state.failures += 1
  state.retryAt =
    Date.now() +
    Math.min(RETRY_BASE_MS * 2 ** (state.failures - 1), RETRY_MAX_MS)
}

function scheduleRetry(baseUrl: string, state: ManifestState) {
  if (state.retryTimer !== undefined || state.waiters.size === 0) return
  state.retryTimer = setTimeout(() => {
    state.retryTimer = undefined
    // The timer is the retry: a timer that fires a little early (clock
    // step, timer coalescing) must not be refused by the backoff window.
    state.retryAt = 0
    if (state.waiters.size === 0) return
    if (state.catalogue) wakeWaiters(state)
    else void loadManifest(baseUrl)
  }, backoffRemaining(state))
}

function loadManifest(baseUrl: string): Promise<Catalogue | null> {
  const state = manifestState(baseUrl)
  if (state.catalogue) return Promise.resolve(state.catalogue)
  if (state.pending) return state.pending
  if (backoffRemaining(state) > 0) return Promise.resolve(null)

  state.pending = fetchManifest(baseUrl).then((catalogue) => {
    state.pending = undefined
    if (catalogue) {
      state.catalogue = catalogue
      state.failures = 0
      wakeWaiters(state)
    } else {
      noteFailure(state)
      scheduleRetry(baseUrl, state)
    }
    return catalogue
  })
  return state.pending
}

function waitForManifest(baseUrl: string, wake: () => void): () => void {
  const state = manifestState(baseUrl)
  state.waiters.add(wake)
  scheduleRetry(baseUrl, state)
  return () => {
    state.waiters.delete(wake)
    if (state.waiters.size === 0 && state.retryTimer !== undefined) {
      clearTimeout(state.retryTimer)
      state.retryTimer = undefined
    }
  }
}

// On the default (ranged) URL, SVGs are read from the exact version the
// manifest names: immutable, cached for a year, and guaranteed to be the art
// that manifest was published with. A custom baseUrl is used as given.
const EXACT_VERSION = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.]+)?$/

function svgBaseFor(baseUrl: string, catalogue: Catalogue): string {
  return baseUrl === DEFAULT_CATALOGUE_BASE_URL &&
    EXACT_VERSION.test(catalogue.version)
    ? pinnedCatalogueBaseUrl(catalogue.version)
    : baseUrl
}

interface Target {
  url: string
  name: string | undefined
}

// Null = the manifest does not know this value: render the fallback and make
// no SVG request.
function targetFor(
  catalogue: Catalogue,
  baseUrl: string,
  value: string | number,
  type: IconType | undefined,
  variant: 'full' | 'mono',
): Target | null {
  const hit = catalogue.resolve(value, type ? { type } : {})
  if (!hit) return null
  return {
    url: `${svgBaseFor(baseUrl, catalogue)}/${catalogue.svgPath(hit, variant)}`,
    name: catalogue.getMeta(hit)?.name,
  }
}

export interface CatalogueFallbackProps extends Omit<
  SVGProps<SVGSVGElement>,
  'ref'
> {
  /** The caller's original value: an id, symbol, alias or chain id. */
  value: string | number
  iconType?: IconType
  mono?: boolean
  size?: number | string
  fallback?: ReactNode
}

interface FallbackState {
  key: string
  content: SvgReactContent | null
  name: string | undefined
}

function cachedState(
  target: Target | null,
  idPrefix: string,
): Pick<FallbackState, 'content' | 'name'> {
  const text = target ? cacheGet(target.url) : undefined
  return {
    content:
      target && typeof text === 'string'
        ? cachedContentFor(target.url, text, idPrefix)
        : null,
    name: target?.name,
  }
}

export function CatalogueFallback({
  value,
  iconType,
  mono = false,
  size = 32,
  fallback,
  ...props
}: CatalogueFallbackProps) {
  const variant = mono ? 'mono' : 'full'
  const baseUrl = useIconConfig().baseUrl.replace(/\/+$/, '')
  // Per-instance prefix for the SVG's resource ids: without it two mounts
  // of the same fetched SVG collide on document-global url(#...) lookups.
  // The sanitize strips React's useId delimiters, unsafe in CSS url() tokens.
  const idPrefix = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const requestKey = `${baseUrl}|${iconType ?? 'auto'}|${value}|${variant}`

  const loaded = manifests.get(baseUrl)?.catalogue
  const initial = useMemo(
    () =>
      cachedState(
        loaded ? targetFor(loaded, baseUrl, value, iconType, variant) : null,
        idPrefix,
      ),
    [loaded, baseUrl, value, iconType, variant, idPrefix],
  )
  const [state, setState] = useState<FallbackState>(() => ({
    key: requestKey,
    ...initial,
  }))
  const current =
    state.key === requestKey ? state : { key: requestKey, ...initial }
  // Bumped by the shared retry after a network failure (manifest or SVG), to
  // re-run the effect below for fallbacks mounted during the outage.
  const [wakeups, setWakeups] = useState(0)

  useEffect(() => {
    if (current.content) return

    let cancelled = false
    let stopWaiting: (() => void) | undefined
    const waitForRetry = () => {
      if (cancelled) return
      stopWaiting = waitForManifest(baseUrl, () => setWakeups((n) => n + 1))
    }
    loadManifest(baseUrl)
      .then(async (catalogue) => {
        if (!catalogue) {
          waitForRetry()
          return null
        }
        const target = targetFor(catalogue, baseUrl, value, iconType, variant)
        if (!target) return null
        const text = await fetchSvg(target.url)
        if (text === null) {
          // A definitive miss (404) is negative-cached and final. Anything
          // else was a network error: back off and retry with the others.
          if (cacheGet(target.url) === undefined) {
            noteFailure(manifestState(baseUrl))
            waitForRetry()
          }
          return null
        }
        manifestState(baseUrl).failures = 0
        // Convert once and memoise on the cache entry so other mounts of the
        // same URL reuse it (id-free SVGs only, see cachedContentFor). An
        // unparseable body is negative-cached so other mounts skip the parse.
        const content = cachedContentFor(target.url, text, idPrefix)
        if (!content) cacheSet(target.url, null)
        return { content, name: target.name }
      })
      .then((result) => {
        if (cancelled) return
        setState({
          key: requestKey,
          content: result?.content ?? null,
          name: result?.name,
        })
      })

    return () => {
      cancelled = true
      stopWaiting?.()
    }
  }, [
    current.content,
    baseUrl,
    value,
    iconType,
    variant,
    idPrefix,
    requestKey,
    wakeups,
  ])

  if (!current.content) return <>{fallback ?? null}</>

  const monoProps = mono ? { fill: 'currentColor' } : {}

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox={current.content.viewBox}
      role="img"
      aria-label={current.name ?? String(value)}
      {...monoProps}
      {...props}
    >
      {current.content.node}
    </svg>
  )
}
