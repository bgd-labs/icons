// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, waitFor } from '@testing-library/react'

// catalogue-fallback.tsx owns module-level state (manifest promises, the SVG
// cache with FIFO + negative-cache TTL, the in-flight map). All of it is
// process-global, so every test starts from a clean module graph:
// vi.resetModules() + a fresh dynamic import gives each test its own state.
// IconProvider is re-imported from the SAME graph so the React context the
// fallback reads matches the one we render.
interface FreshModules {
  CatalogueFallback: typeof import('../catalogue-fallback').CatalogueFallback
  IconProvider: typeof import('../icon-provider').IconProvider
}

async function loadFresh(): Promise<FreshModules> {
  vi.resetModules()
  const fallbackMod = await import('../catalogue-fallback')
  const providerMod = await import('../icon-provider')
  return {
    CatalogueFallback: fallbackMod.CatalogueFallback,
    IconProvider: providerMod.IconProvider,
  }
}

const BASE = 'https://icons.test/catalogue'
const MANIFEST_URL = `${BASE}/manifest.json`

// Same framing the real codec decodes (internal/codec.ts): rows split by RS,
// fields by US. Meta row: id, name, brandColor, placeholder, symbol, chainId.
// Alias row: id then every non-self key.
const US = '\x1F'
const RS = '\x1E'

interface Entry {
  id: string
  name: string
  aliases?: string[]
  chainId?: number
}

function manifest(entries: {
  token?: Entry[]
  chain?: Entry[]
  brand?: Entry[]
}) {
  const meta = (list: Entry[] = []) =>
    list
      .map((e) => [e.id, e.name, '', '', '', e.chainId ?? ''].join(US))
      .join(RS)
  const aliases = (list: Entry[] = []) =>
    list
      .map((e) =>
        [
          e.id,
          ...(e.aliases ?? []),
          ...(e.chainId === undefined ? [] : [String(e.chainId)]),
        ].join(US),
      )
      .join(RS)
  return {
    format: 1,
    version: '0.0.0-test',
    meta: {
      token: meta(entries.token),
      chain: meta(entries.chain),
      brand: meta(entries.brand),
    },
    aliases: {
      token: aliases(entries.token),
      chain: aliases(entries.chain),
      brand: aliases(entries.brand),
    },
  }
}

function svg(viewBox = '0 0 40 40', fill = '#abcdef'): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}"><circle cx="8" cy="8" r="8" fill="${fill}"/></svg>`
}

function okJson(body: unknown) {
  return { ok: true, status: 200, json: async () => body }
}

function okText(text: string) {
  return { ok: true, status: 200, text: async () => text }
}

function notFound() {
  return { ok: false, status: 404, text: async () => 'Not Found' }
}

// Routes fetches like the CDN would: the manifest URL gets the manifest,
// known SVG paths get their body, anything else 404s.
function fakeCdn(
  manifestBody: unknown,
  svgs: Record<string, string | ReturnType<typeof notFound>> = {},
) {
  return vi.fn().mockImplementation(async (url: string) => {
    if (url === MANIFEST_URL) return okJson(manifestBody)
    const path = url.startsWith(`${BASE}/`) ? url.slice(BASE.length + 1) : url
    const hit = svgs[path]
    if (typeof hit === 'string') return okText(hit)
    return hit ?? notFound()
  })
}

function svgCalls(fetchSpy: ReturnType<typeof vi.fn>): string[] {
  return fetchSpy.mock.calls
    .map((c) => c[0] as string)
    .filter((url) => url !== MANIFEST_URL)
}

function manifestCalls(fetchSpy: ReturnType<typeof vi.fn>): number {
  return fetchSpy.mock.calls.filter((c) => c[0] === MANIFEST_URL).length
}

function renderFallback(
  { CatalogueFallback, IconProvider }: FreshModules,
  props: { value: string | number } & Record<string, unknown>,
) {
  return render(
    <IconProvider baseUrl={BASE} enableFallback>
      <CatalogueFallback {...props} />
    </IconProvider>,
  )
}

const FB = <span data-testid="fb">x</span>

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('CatalogueFallback: what the manifest decides', () => {
  it('value absent from the manifest: zero SVG requests, renders the fallback', async () => {
    const mods = await loadFresh()
    const fetchSpy = fakeCdn(manifest({ token: [{ id: 'known', name: 'K' }] }))
    vi.stubGlobal('fetch', fetchSpy)

    const { container } = renderFallback(mods, {
      value: 'not-in-manifest',
      fallback: FB,
    })

    await waitFor(() => expect(manifestCalls(fetchSpy)).toBe(1))
    await act(async () => {})
    expect(container.querySelector('[data-testid="fb"]')).not.toBeNull()
    expect(container.querySelector('svg')).toBeNull()
    expect(svgCalls(fetchSpy)).toEqual([])
  })

  it('numeric chain id the manifest knows but the installed package does not renders the fetched SVG', async () => {
    const mods = await loadFresh()
    const fetchSpy = fakeCdn(
      manifest({
        chain: [{ id: 'newchain', name: 'New Chain', chainId: 99999 }],
      }),
      { 'chains/newchain_full.svg': svg('0 0 32 32') },
    )
    vi.stubGlobal('fetch', fetchSpy)

    const { container } = renderFallback(mods, {
      value: 99999,
      iconType: 'chain',
    })

    await waitFor(() => expect(container.querySelector('svg')).not.toBeNull())
    expect(svgCalls(fetchSpy)).toEqual([`${BASE}/chains/newchain_full.svg`])
    expect(container.querySelector('svg')!.getAttribute('aria-label')).toBe(
      'New Chain',
    )
  })

  it('an alias resolves to the canonical id and mono picks the mono file', async () => {
    const mods = await loadFresh()
    const fetchSpy = fakeCdn(
      manifest({ token: [{ id: 'realtoken', name: 'Real', aliases: ['rt'] }] }),
      { 'tokens/realtoken_mono.svg': svg() },
    )
    vi.stubGlobal('fetch', fetchSpy)

    const { container } = renderFallback(mods, { value: 'RT', mono: true })

    await waitFor(() => expect(container.querySelector('svg')).not.toBeNull())
    expect(svgCalls(fetchSpy)).toEqual([`${BASE}/tokens/realtoken_mono.svg`])
    expect(container.querySelector('svg')!.getAttribute('fill')).toBe(
      'currentColor',
    )
  })

  it('an explicit type is honoured; an untyped value of a shared id is token-first', async () => {
    const mods = await loadFresh()
    const both = manifest({
      token: [{ id: 'shared', name: 'Shared Token' }],
      chain: [{ id: 'shared', name: 'Shared Chain' }],
    })
    const svgs = {
      'tokens/shared_full.svg': svg('0 0 11 11'),
      'chains/shared_full.svg': svg('0 0 22 22'),
    }
    vi.stubGlobal('fetch', fakeCdn(both, svgs))

    const typed = renderFallback(mods, { value: 'shared', iconType: 'chain' })
    await waitFor(() =>
      expect(typed.container.querySelector('svg')).not.toBeNull(),
    )
    expect(typed.container.querySelector('svg')!.getAttribute('viewBox')).toBe(
      '0 0 22 22',
    )

    const untyped = renderFallback(mods, { value: 'shared' })
    await waitFor(() =>
      expect(untyped.container.querySelector('svg')).not.toBeNull(),
    )
    expect(
      untyped.container.querySelector('svg')!.getAttribute('viewBox'),
    ).toBe('0 0 11 11')
  })

  it('renders size, role and the manifest name as the accessible label', async () => {
    const mods = await loadFresh()
    vi.stubGlobal(
      'fetch',
      fakeCdn(manifest({ token: [{ id: 'a', name: 'Asset A' }] }), {
        'tokens/a_full.svg': svg('0 0 48 48'),
      }),
    )

    const { container } = renderFallback(mods, { value: 'a', size: 64 })

    await waitFor(() => expect(container.querySelector('svg')).not.toBeNull())
    const el = container.querySelector('svg')!
    expect(el.getAttribute('viewBox')).toBe('0 0 48 48')
    expect(el.getAttribute('aria-label')).toBe('Asset A')
    expect(el.getAttribute('width')).toBe('64')
    expect(el.getAttribute('role')).toBe('img')
    expect(el.querySelector('circle')).not.toBeNull()
  })

  it('a value that normalizes to nothing never requests an SVG', async () => {
    const mods = await loadFresh()
    const fetchSpy = fakeCdn(manifest({ token: [{ id: 'a', name: 'A' }] }), {
      'tokens/_full.svg': svg(),
    })
    vi.stubGlobal('fetch', fetchSpy)

    renderFallback(mods, { value: '!!!', fallback: FB })

    await act(async () => {
      await new Promise((r) => setTimeout(r, 0))
    })
    expect(svgCalls(fetchSpy)).toEqual([])
  })
})

describe('CatalogueFallback: requests are shared and cached', () => {
  it('20 mounts of the same value: exactly 1 manifest fetch and 1 SVG fetch', async () => {
    const mods = await loadFresh()
    const fetchSpy = fakeCdn(
      manifest({ token: [{ id: 'shared', name: 'S' }] }),
      {
        'tokens/shared_full.svg': svg(),
      },
    )
    vi.stubGlobal('fetch', fetchSpy)

    const { container } = render(
      <mods.IconProvider baseUrl={BASE} enableFallback>
        {Array.from({ length: 20 }, (_, i) => (
          <mods.CatalogueFallback key={i} value="shared" />
        ))}
      </mods.IconProvider>,
    )

    await waitFor(() =>
      expect(container.querySelectorAll('svg').length).toBe(20),
    )
    expect(manifestCalls(fetchSpy)).toBe(1)
    expect(svgCalls(fetchSpy)).toHaveLength(1)
  })

  it('mount, unmount, remount: renders immediately and issues no further request', async () => {
    const mods = await loadFresh()
    const fetchSpy = fakeCdn(manifest({ token: [{ id: 'c', name: 'C' }] }), {
      'tokens/c_full.svg': svg('0 0 50 50'),
    })
    vi.stubGlobal('fetch', fetchSpy)

    const first = renderFallback(mods, { value: 'c' })
    await waitFor(() =>
      expect(first.container.querySelector('svg')).not.toBeNull(),
    )
    first.unmount()
    const before = fetchSpy.mock.calls.length

    // Manifest and SVG are both cached, so the first render already has content.
    const second = renderFallback(mods, { value: 'c' })
    expect(second.container.querySelector('svg')!.getAttribute('viewBox')).toBe(
      '0 0 50 50',
    )
    await act(async () => {})
    expect(fetchSpy.mock.calls.length).toBe(before)
  })

  it('evicts the oldest SVG once the cache exceeds 200 entries', async () => {
    const mods = await loadFresh()
    const ids = Array.from(
      { length: 201 },
      (_, i) => `evict${String(i).padStart(3, '0')}`,
    )
    const svgs = Object.fromEntries(
      ids.map((id) => [`tokens/${id}_full.svg`, svg()]),
    )
    const fetchSpy = fakeCdn(
      manifest({ token: ids.map((id) => ({ id, name: id })) }),
      svgs,
    )
    vi.stubGlobal('fetch', fetchSpy)

    for (const id of ids) {
      const r = renderFallback(mods, { value: id })
      await waitFor(() =>
        expect(r.container.querySelector('svg')).not.toBeNull(),
      )
      r.unmount()
    }
    expect(svgCalls(fetchSpy)).toHaveLength(201)

    const back = renderFallback(mods, { value: ids[0] })
    await waitFor(() =>
      expect(back.container.querySelector('svg')).not.toBeNull(),
    )
    expect(svgCalls(fetchSpy)).toHaveLength(202)
  })
})

describe('CatalogueFallback: failures', () => {
  it('a manifest outage heals in place: the mounted fallback renders once a backed-off retry succeeds', async () => {
    const mods = await loadFresh()
    const body = manifest({ token: [{ id: 'flaky', name: 'Flaky' }] })
    const fetchSpy = vi
      .fn()
      .mockRejectedValueOnce(new Error('network down'))
      .mockImplementation(async (url: string) =>
        url === MANIFEST_URL ? okJson(body) : okText(svg('0 0 70 70')),
      )
    vi.stubGlobal('fetch', fetchSpy)
    vi.useFakeTimers()

    const a = renderFallback(mods, { value: 'flaky', fallback: FB })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(manifestCalls(fetchSpy)).toBe(1)
    expect(a.container.querySelector('[data-testid="fb"]')).not.toBeNull()

    const b = renderFallback(mods, { value: 'flaky', fallback: FB })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(29_000)
    })
    expect(manifestCalls(fetchSpy)).toBe(1)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_000)
    })
    expect(manifestCalls(fetchSpy)).toBe(2)
    for (const view of [a, b]) {
      expect(view.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
        '0 0 70 70',
      )
    }
  })

  it('retries back off while a fallback waits, and stop once none is mounted', async () => {
    const mods = await loadFresh()
    const fetchSpy = vi.fn().mockRejectedValue(new Error('down'))
    vi.stubGlobal('fetch', fetchSpy)
    vi.useFakeTimers()

    const view = renderFallback(mods, { value: 'x', fallback: FB })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5 * 60_000)
    })
    expect(fetchSpy).toHaveBeenCalledTimes(4)

    view.unmount()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60 * 60_000)
    })
    expect(fetchSpy).toHaveBeenCalledTimes(4)
  })

  it('a retry timer that fires before its backoff deadline still retries', async () => {
    const mods = await loadFresh()
    const body = manifest({ token: [{ id: 'early', name: 'Early' }] })
    const fetchSpy = vi
      .fn()
      .mockRejectedValueOnce(new Error('network down'))
      .mockImplementation(async (url: string) =>
        url === MANIFEST_URL ? okJson(body) : okText(svg('0 0 50 50')),
      )
    vi.stubGlobal('fetch', fetchSpy)
    vi.useFakeTimers()

    const view = renderFallback(mods, { value: 'early', fallback: FB })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })
    vi.setSystemTime(Date.now() - 1_000)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000)
    })
    expect(manifestCalls(fetchSpy)).toBe(2)
    expect(view.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 50 50',
    )
  })

  it('a transient SVG failure after the manifest loaded is retried in place; a 404 is not', async () => {
    const mods = await loadFresh()
    const body = manifest({
      token: [
        { id: 'blip', name: 'Blip' },
        { id: 'gone', name: 'Gone' },
      ],
    })
    let svgDown = true
    const fetchSpy = vi.fn(async (url: string) => {
      if (url === MANIFEST_URL) return okJson(body)
      if (url.includes('gone_')) return notFound()
      if (svgDown) throw new Error('offline')
      return okText(svg('0 0 60 60'))
    })
    vi.stubGlobal('fetch', fetchSpy)
    vi.useFakeTimers()

    const blip = renderFallback(mods, { value: 'blip', fallback: FB })
    renderFallback(mods, { value: 'gone', fallback: FB })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(blip.container.querySelector('[data-testid="fb"]')).not.toBeNull()

    svgDown = false
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000)
    })
    expect(blip.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 60 60',
    )
    expect(svgCalls(fetchSpy).filter((u) => u.includes('gone_'))).toHaveLength(
      1,
    )
  })

  it('a backoff window stretched by a backwards clock step is not obeyed', async () => {
    const mods = await loadFresh()
    const body = manifest({ token: [{ id: 'skew', name: 'Skew' }] })
    const fetchSpy = vi
      .fn()
      .mockRejectedValueOnce(new Error('network down'))
      .mockImplementation(async (url: string) =>
        url === MANIFEST_URL ? okJson(body) : okText(svg('0 0 44 44')),
      )
    vi.stubGlobal('fetch', fetchSpy)
    vi.useFakeTimers()

    const first = renderFallback(mods, { value: 'skew', fallback: FB })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })
    first.unmount()
    vi.setSystemTime(Date.now() - 60 * 60_000)

    const second = renderFallback(mods, { value: 'skew', fallback: FB })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(manifestCalls(fetchSpy)).toBe(2)
    expect(second.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 44 44',
    )
  })

  it('a recovered SVG outage resets the backoff for the next failure', async () => {
    const mods = await loadFresh()
    const body = manifest({
      token: [
        { id: 'one', name: 'One' },
        { id: 'two', name: 'Two' },
      ],
    })
    let failing = 2
    let twoDown = false
    const fetchSpy = vi.fn(async (url: string) => {
      if (url === MANIFEST_URL) return okJson(body)
      if (url.includes('one_') && failing-- > 0) throw new Error('offline')
      if (url.includes('two_') && twoDown) throw new Error('blip')
      return okText(svg('0 0 33 33'))
    })
    vi.stubGlobal('fetch', fetchSpy)
    vi.useFakeTimers()

    const one = renderFallback(mods, { value: 'one', fallback: FB })
    for (const step of [0, 30_000, 60_000]) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(step)
      })
    }
    expect(one.container.querySelector('svg')).not.toBeNull()

    twoDown = true
    const two = renderFallback(mods, { value: 'two', fallback: FB })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })
    twoDown = false
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000)
    })
    expect(two.container.querySelector('svg')?.getAttribute('viewBox')).toBe(
      '0 0 33 33',
    )
  })

  it.each([
    ['a non-2xx status', async () => notFound()],
    ['an unknown manifest format', async () => okJson({ format: 2 })],
    [
      'a body that is not JSON',
      async () => ({
        ok: true,
        status: 200,
        json: async () => {
          throw new SyntaxError('bad json')
        },
      }),
    ],
  ])(
    'manifest with %s renders the fallback and makes no SVG request',
    async (_n, respond) => {
      const mods = await loadFresh()
      const fetchSpy = vi.fn().mockImplementation(respond)
      vi.stubGlobal('fetch', fetchSpy)

      const { container } = renderFallback(mods, { value: 'eth', fallback: FB })

      await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(1))
      await act(async () => {})
      expect(container.querySelector('[data-testid="fb"]')).not.toBeNull()
      expect(fetchSpy).toHaveBeenCalledTimes(1)
    },
  )

  it('an SVG that 404s is negative-cached: a second mount does not refetch it', async () => {
    const mods = await loadFresh()
    const fetchSpy = fakeCdn(manifest({ token: [{ id: 'gone', name: 'G' }] }))
    vi.stubGlobal('fetch', fetchSpy)

    const a = renderFallback(mods, { value: 'gone', fallback: FB })
    await waitFor(() => expect(svgCalls(fetchSpy)).toHaveLength(1))
    await act(async () => {})
    a.unmount()

    const b = renderFallback(mods, { value: 'gone', fallback: FB })
    await act(async () => {})
    expect(b.container.querySelector('[data-testid="fb"]')).not.toBeNull()
    expect(svgCalls(fetchSpy)).toHaveLength(1)
  })

  it('negative cache expires after 60s: a new mount fetches the SVG again', async () => {
    const mods = await loadFresh()
    vi.useFakeTimers()
    const fetchSpy = fakeCdn(manifest({ token: [{ id: 'ttl', name: 'T' }] }))
    vi.stubGlobal('fetch', fetchSpy)

    const a = renderFallback(mods, { value: 'ttl', fallback: FB })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(svgCalls(fetchSpy)).toHaveLength(1)
    a.unmount()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_001)
    })
    const b = renderFallback(mods, { value: 'ttl', fallback: FB })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(svgCalls(fetchSpy)).toHaveLength(2)
    b.unmount()
  })

  it('a transient SVG network error is not negative-cached', async () => {
    const mods = await loadFresh()
    const body = manifest({ token: [{ id: 'blip', name: 'Blip' }] })
    let svgAttempts = 0
    const fetchSpy = vi.fn().mockImplementation(async (url: string) => {
      if (url === MANIFEST_URL) return okJson(body)
      if (svgAttempts++ === 0) throw new Error('network down')
      return okText(svg('0 0 70 70'))
    })
    vi.stubGlobal('fetch', fetchSpy)

    const a = renderFallback(mods, { value: 'blip', fallback: FB })
    await waitFor(() => expect(svgAttempts).toBe(1))
    await act(async () => {})
    expect(a.container.querySelector('[data-testid="fb"]')).not.toBeNull()
    a.unmount()

    const b = renderFallback(mods, { value: 'blip' })
    await waitFor(() => expect(b.container.querySelector('svg')).not.toBeNull())
    expect(svgAttempts).toBe(2)
  })

  it('SVG fetch times out after 8s with the fallback, and is treated as transient', async () => {
    const mods = await loadFresh()
    vi.useFakeTimers()
    const body = manifest({ token: [{ id: 'slow', name: 'Slow' }] })
    let aborted = false
    const fetchSpy = vi
      .fn()
      .mockImplementation((url: string, init: { signal: AbortSignal }) => {
        if (url === MANIFEST_URL) return Promise.resolve(okJson(body))
        return new Promise((_resolve, reject) => {
          init.signal.addEventListener('abort', () => {
            aborted = true
            reject(new DOMException('aborted', 'AbortError'))
          })
        })
      })
    vi.stubGlobal('fetch', fetchSpy)

    const a = renderFallback(mods, { value: 'slow', fallback: FB })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(7_999)
    })
    expect(aborted).toBe(false)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2)
    })
    expect(aborted).toBe(true)
    expect(a.container.querySelector('[data-testid="fb"]')).not.toBeNull()
    a.unmount()

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(okText(svg('0 0 90 90'))))
    const b = renderFallback(mods, { value: 'slow' })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1)
    })
    expect(b.container.querySelector('svg')!.getAttribute('viewBox')).toBe(
      '0 0 90 90',
    )
  })

  it('an unparseable SVG body renders the fallback and is not refetched', async () => {
    const mods = await loadFresh()
    const fetchSpy = fakeCdn(
      manifest({ token: [{ id: 'bad', name: 'Bad' }] }),
      {
        'tokens/bad_full.svg': 'this is not an svg at all',
      },
    )
    vi.stubGlobal('fetch', fetchSpy)

    const a = renderFallback(mods, { value: 'bad', fallback: FB })
    await waitFor(() =>
      expect(a.container.querySelector('[data-testid="fb"]')).not.toBeNull(),
    )
    await waitFor(() => expect(svgCalls(fetchSpy)).toHaveLength(1))
    a.unmount()

    const b = renderFallback(mods, { value: 'bad', fallback: FB })
    await act(async () => {})
    expect(b.container.querySelector('[data-testid="fb"]')).not.toBeNull()
    expect(svgCalls(fetchSpy)).toHaveLength(1)
  })
})

describe('CatalogueFallback: security', () => {
  // The sanitizer has unit coverage in sanitize-svg.test.ts. This drives a
  // hostile CDN body all the way to the DOM: rendering fetched text through
  // dangerouslySetInnerHTML would leave these vectors live and fail here.
  const MALICIOUS = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
    <script>window.__pwned = 1</script>
    <circle cx="16" cy="16" r="8" fill="#abcdef" onload="window.__pwned = 2"/>
    <a href="https://evil.example/track"><rect width="4" height="4"/></a>
    <circle cx="8" cy="8" r="2" fill="url(https://evil.example/paint.svg#p)"/>
    <image href="https://evil.example/pixel.png" width="1" height="1"/>
  </svg>`

  it('strips scripts, event handlers and remote references from a fetched SVG', async () => {
    const mods = await loadFresh()
    vi.stubGlobal(
      'fetch',
      fakeCdn(manifest({ token: [{ id: 'hostile', name: 'H' }] }), {
        'tokens/hostile_full.svg': MALICIOUS,
      }),
    )

    const { container } = renderFallback(mods, { value: 'hostile' })

    await waitFor(() => expect(container.querySelector('svg')).not.toBeNull())
    const html = container.innerHTML
    expect((window as unknown as { __pwned?: number }).__pwned).toBeUndefined()
    expect(html).not.toMatch(/<script/i)
    expect(html).not.toMatch(/onload/i)
    expect(html).not.toMatch(/<image/i)
    expect(html).not.toMatch(/evil\.example/)
    expect(container.querySelector('circle[fill="#abcdef"]')).not.toBeNull()
  })

  it('a manifest id that would climb out of its directory is never requested', async () => {
    const mods = await loadFresh()
    const fetchSpy = fakeCdn(
      manifest({
        token: [{ id: '../../secret', name: 'Evil', aliases: ['evil'] }],
      }),
    )
    vi.stubGlobal('fetch', fetchSpy)

    renderFallback(mods, { value: 'evil', fallback: FB })

    await waitFor(() => expect(manifestCalls(fetchSpy)).toBe(1))
    await act(async () => {})
    expect(svgCalls(fetchSpy)).toEqual([])
  })

  it('gives two mounts of the same id-bearing SVG distinct resource ids', async () => {
    const mods = await loadFresh()
    const withIds = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><defs><linearGradient id="g"><stop offset="0" stop-color="#000"/></linearGradient></defs><circle r="8" fill="url(#g)"/></svg>`
    vi.stubGlobal(
      'fetch',
      fakeCdn(manifest({ token: [{ id: 'grad', name: 'Grad' }] }), {
        'tokens/grad_full.svg': withIds,
      }),
    )

    const { container } = render(
      <mods.IconProvider baseUrl={BASE} enableFallback>
        <mods.CatalogueFallback value="grad" />
        <mods.CatalogueFallback value="grad" />
      </mods.IconProvider>,
    )

    await waitFor(() =>
      expect(container.querySelectorAll('svg').length).toBe(2),
    )
    const ids = [...container.querySelectorAll('linearGradient')].map((g) =>
      g.getAttribute('id'),
    )
    expect(ids).toHaveLength(2)
    expect(new Set(ids).size).toBe(2)
  })
})

describe('Icon integration (lazy CatalogueFallback boundary)', () => {
  it('<IconProvider enableFallback><Icon value="unknown" /></IconProvider> renders an SVG the manifest knows', async () => {
    vi.resetModules()
    const { Icon, IconProvider } = await import('../index')
    const fetchSpy = fakeCdn(
      manifest({ token: [{ id: 'brandnewtoken', name: 'Brand New' }] }),
      { 'tokens/brandnewtoken_full.svg': svg('0 0 55 55') },
    )
    vi.stubGlobal('fetch', fetchSpy)

    const { container } = render(
      <IconProvider baseUrl={BASE} enableFallback>
        <Icon value="brandnewtoken" />
      </IconProvider>,
    )

    await waitFor(
      () =>
        expect(
          container.querySelector('svg[aria-label="Brand New"]'),
        ).not.toBeNull(),
      { timeout: 3000 },
    )
    expect(
      container
        .querySelector('svg[aria-label="Brand New"]')!
        .getAttribute('viewBox'),
    ).toBe('0 0 55 55')
  })
})

describe('CatalogueFallback: default CDN location', () => {
  it('revalidates the ranged manifest and reads SVGs from the exact version it names', async () => {
    vi.resetModules()
    const { CatalogueFallback } = await import('../catalogue-fallback')
    const { IconProvider } = await import('../icon-provider')
    const { DEFAULT_CATALOGUE_BASE_URL, pinnedCatalogueBaseUrl } =
      await import('../generated/catalogue-url')
    const body = {
      ...manifest({ token: [{ id: 'fresh', name: 'Fresh' }] }),
      version: '0.9.1',
    }
    const fetchSpy = vi.fn(async (url: string, _init?: RequestInit) =>
      url.endsWith('/manifest.json') ? okJson(body) : okText(svg()),
    )
    vi.stubGlobal('fetch', fetchSpy)

    const view = render(
      <IconProvider enableFallback>
        <CatalogueFallback value="fresh" />
      </IconProvider>,
    )
    await waitFor(() =>
      expect(view.container.querySelector('svg')).not.toBeNull(),
    )

    expect(fetchSpy.mock.calls.map((c) => c[0])).toEqual([
      `${DEFAULT_CATALOGUE_BASE_URL}/manifest.json`,
      `${pinnedCatalogueBaseUrl('0.9.1')}/tokens/fresh_full.svg`,
    ])
    expect(pinnedCatalogueBaseUrl('0.9.1')).toContain('@0.9.1/')
    expect(fetchSpy.mock.calls[0][1]).toMatchObject({ cache: 'no-cache' })
  })
})
