import { useEffect, useState } from 'react'

/**
 * Two heavy, non-critical payloads load behind the first paint and are shared
 * by everything that needs them: the raw SVG strings (~160 KB gz, for the
 * wireframe stage, copy and download) and the on-chain address book (for
 * address search and the inspector's address list). Both are prefetched on
 * idle, so by the time someone clicks an icon they're usually already here.
 */
function lazyModule<T>(load: () => Promise<T>) {
  let value: T | null = null
  let pending: Promise<T> | null = null
  const get = () =>
    (pending ??= load().then((m) => {
      value = m
      return m
    }))
  function useModule(enabled = true): T | null {
    const [m, setM] = useState<T | null>(value)
    useEffect(() => {
      if (m || !enabled) return
      let live = true
      get().then((v) => live && setM(v))
      return () => {
        live = false
      }
    }, [m, enabled])
    return m
  }
  return { get, useModule }
}

export const svgModule = lazyModule(() => import('@bgd-labs/icons/svg'))
export const addressModule = lazyModule(() => import('./addresses'))

export function prefetchOnIdle() {
  const run = () => {
    void svgModule.get()
    void addressModule.get()
  }
  if ('requestIdleCallback' in window)
    requestIdleCallback(run, { timeout: 2500 })
  else setTimeout(run, 1200)
}
