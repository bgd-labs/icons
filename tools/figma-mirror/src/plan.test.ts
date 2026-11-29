import { describe, expect, it } from 'vitest'
import { buildBundle, parseBundle } from './bundle.ts'
import type { MirrorBundle, MirrorIcon } from './bundle.ts'
import { LAYOUT, planMirror, reconcile } from './plan.ts'
import type { ExistingSet } from './plan.ts'

const icon = (
  type: MirrorIcon['type'],
  id: string,
  extra: Partial<MirrorIcon> = {},
): MirrorIcon => ({
  type,
  id,
  name: id.toUpperCase(),
  aliases: [],
  fullSvg: `<svg id="${id}-full"/>`,
  monoSvg: `<svg id="${id}-mono"/>`,
  ...extra,
})

const bundle: MirrorBundle = {
  schema: 1,
  icons: [
    icon('token', 'usdc', {
      symbol: 'USDC',
      aliases: ['usdce', 'USDC.e'],
      brandColor: '#3e73c2',
    }),
    icon('token', 'aave'),
    icon('chain', 'base', { chainId: 8453, aliases: ['84532'] }),
    icon('brand', 'metamask'),
  ],
  frames: [
    { id: 'wa', prefixes: ['wa'], fullSvg: '<svg/>', monoSvg: '<svg/>' },
    { id: 'a', prefixes: ['a', 'aa'], fullSvg: '<svg/>', monoSvg: '<svg/>' },
  ],
}

const clone = (b: MirrorBundle): MirrorBundle => JSON.parse(JSON.stringify(b))

describe('planMirror', () => {
  it('builds the four pages in fixed order', () => {
    expect(planMirror(bundle).pages.map((p) => p.name)).toEqual([
      'Tokens',
      'Chains',
      'Brands',
      'Frames',
    ])
  })

  it('sorts sets by id regardless of bundle order', () => {
    const tokens = planMirror(bundle).pages[0].sets
    expect(tokens.map((s) => s.name)).toEqual(['aave', 'usdc'])
    const frames = planMirror(bundle).pages[3].sets
    expect(frames.map((s) => s.name)).toEqual(['a', 'wa'])
  })

  it('gives every set Full and Mono variants of the right artwork', () => {
    const [set] = planMirror(bundle).pages[2].sets
    expect(set.key).toBe('brand:metamask')
    expect(set.variants.map((v) => [v.name, v.svg])).toEqual([
      ['Variant=Full', '<svg id="metamask-full"/>'],
      ['Variant=Mono', '<svg id="metamask-mono"/>'],
    ])
  })

  it('writes name, symbol, aliases and chainId into the description', () => {
    const usdc = planMirror(bundle).pages[0].sets[1]
    expect(usdc.description).toBe(
      'name: USDC\nsymbol: USDC\naliases: usdce, USDC.e\nbrandColor: #3e73c2',
    )
    const base = planMirror(bundle).pages[1].sets[0]
    expect(base.description).toContain('chainId: 8453')
    expect(base.description).toContain('aliases: 84532')
  })

  it('lays sets out on a grid that wraps and never overlaps', () => {
    const many: MirrorBundle = {
      schema: 1,
      frames: [],
      icons: Array.from({ length: LAYOUT.columns + 1 }, (_, n) =>
        icon('token', `t${String(n).padStart(2, '0')}`),
      ),
    }
    const sets = planMirror(many).pages[0].sets
    expect(sets[0]).toMatchObject({ x: LAYOUT.margin, y: LAYOUT.margin })
    expect(sets[1].x - sets[0].x).toBe(LAYOUT.cellW)
    expect(sets[LAYOUT.columns]).toMatchObject({
      x: LAYOUT.margin,
      y: LAYOUT.margin + LAYOUT.cellH,
    })
    const [full, mono] = sets[0].variants
    expect(mono.dx - full.dx).toBeGreaterThanOrEqual(LAYOUT.icon)
    expect(mono.dx + LAYOUT.icon).toBeLessThan(LAYOUT.cellW)
  })

  it('is deterministic and independent of input order', () => {
    const reversed = {
      ...bundle,
      icons: [...bundle.icons].reverse(),
      frames: [...bundle.frames].reverse(),
    }
    expect(planMirror(reversed)).toEqual(planMirror(bundle))
  })

  it('changes a set hash exactly when what it displays changes', () => {
    const before = planMirror(bundle).pages[0].sets[0]
    const sameArt = planMirror(clone(bundle)).pages[0].sets[0]
    expect(sameArt.hash).toBe(before.hash)

    const edited = clone(bundle)
    edited.icons.find((i) => i.id === 'aave')!.monoSvg = '<svg id="new"/>'
    expect(planMirror(edited).pages[0].sets[0].hash).not.toBe(before.hash)

    const renamed = clone(bundle)
    renamed.icons.find((i) => i.id === 'aave')!.aliases = ['lend']
    expect(planMirror(renamed).pages[0].sets[0].hash).not.toBe(before.hash)
  })
})

describe('reconcile', () => {
  const sets = planMirror(bundle).pages[0].sets
  const existing = (over: Partial<ExistingSet>[] = []): ExistingSet[] =>
    sets.map((s, n) => ({
      nodeId: `n${n}`,
      key: s.key,
      hash: s.hash,
      ...over[n],
    }))

  it('converges: a fully mirrored page needs no creates, updates or removals', () => {
    const a = reconcile(sets, existing())
    expect(a.create).toEqual([])
    expect(a.update).toEqual([])
    expect(a.remove).toEqual([])
    expect(a.keep).toHaveLength(sets.length)
  })

  it('creates everything on an empty page', () => {
    expect(reconcile(sets, []).create).toEqual(sets)
  })

  it('updates changed sets in place, keeping the node', () => {
    const a = reconcile(sets, existing([{ hash: 'stale' }]))
    expect(a.update).toEqual([{ nodeId: 'n0', set: sets[0] }])
    expect(a.create).toEqual([])
  })

  it('removes owned sets that left the catalogue', () => {
    const a = reconcile(sets, [
      ...existing(),
      { nodeId: 'gone', key: 'token:old', hash: 'x' },
    ])
    expect(a.remove).toEqual(['gone'])
  })

  it('keeps one node per key and removes duplicates', () => {
    const a = reconcile(sets, [
      ...existing(),
      { nodeId: 'dup', key: sets[0].key, hash: sets[0].hash },
    ])
    expect(a.remove).toEqual(['dup'])
    expect(a.keep).toHaveLength(sets.length)
  })
})

describe('bundle', () => {
  it('buildBundle carries every field the plugin shows and drops absent ones', () => {
    const b = buildBundle({
      tokens: [
        {
          id: 'usdc',
          name: 'USD Coin',
          symbol: 'USDC',
          aliases: ['usdce'],
          brandColor: '#3e73c2',
          fullSvg: '<svg/>',
          monoSvg: '<svg/>',
        },
      ],
      chains: [
        {
          id: 'base',
          name: 'Base',
          chainId: 8453,
          aliases: [],
          fullSvg: '<svg/>',
          monoSvg: '<svg/>',
        },
      ],
      brands: [],
      frames: [],
    })
    expect(b.icons[0]).toMatchObject({ type: 'token', symbol: 'USDC' })
    expect(b.icons[1]).toMatchObject({ type: 'chain', chainId: 8453 })
    expect('symbol' in b.icons[1]).toBe(false)
  })

  it('parseBundle accepts a built bundle and rejects other JSON', () => {
    expect(parseBundle(JSON.parse(JSON.stringify(bundle)))).toMatchObject({
      ok: true,
    })
    expect(parseBundle({ icons: [] })).toMatchObject({ ok: false })
    expect(
      parseBundle({ ...bundle, icons: [{ type: 'token' }] }),
    ).toMatchObject({ ok: false })
  })
})
