import { describe, expect, it } from 'vitest'
import type { MetaCatalogue } from './catalogue.ts'
import { buildIcon, checkCollisions, formatChangeset } from './icon-build.ts'
import type { BuildInput } from './icon-build.ts'
import { parseDraft } from './icon-draft.ts'
import type { ParsedDraft } from './icon-draft.ts'
import { renderPrBody } from './icon-report.ts'

const meta = (id: string, extra: object = {}) => ({
  id,
  name: id,
  crossType: false,
  aliases: [] as string[],
  ...extra,
})

const catalogue: MetaCatalogue = {
  tokens: [
    { ...meta('usdc'), symbol: 'USDC', aliases: ['usdce'] },
    { ...meta('arb'), symbol: 'ARB' },
  ],
  chains: [{ ...meta('arb'), chainId: 42161, crossType: true }],
  brands: [meta('aave')],
}

const SOURCE =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 32"><rect width="64" height="32" fill="#fff"/><path fill="#336699" d="M8 4h48v24H8z"/></svg>'

function draft(
  over: Record<string, unknown> = {},
  update = false,
): ParsedDraft {
  const r = parseDraft(
    {
      type: 'token',
      name: 'Example Coin',
      symbol: 'EXC',
      full: 'x.svg',
      sources: [{ url: 'https://example.com/kit' }],
      ...over,
    },
    { update },
  )
  if (!r.ok) throw new Error(r.errors.join())
  return r.value
}

const input = (over: Partial<BuildInput> = {}): BuildInput => ({
  draft: draft(),
  fullSource: SOURCE,
  catalogue,
  update: false,
  committed: false,
  ...over,
})

function built(over: Partial<BuildInput> = {}) {
  const r = buildIcon(input(over))
  if (!r.ok) throw new Error(r.errors.join('; '))
  return r.built
}

const EXISTING_FULL =
  '<svg width="32" height="32" viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg"><circle cx="16" cy="16" r="16" fill="#369"/></svg>'
const EXISTING_MONO =
  '<svg width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg"><path fill="currentColor" d="M16 0a16 16 0 1 0 0 32 16 16 0 0 0 0-32m0 8 8 8-8 8-8-8z"/></svg>'

describe('checkCollisions', () => {
  it('refuses an existing triplet unless updating', () => {
    const d = draft({ symbol: 'USDC' })
    expect(checkCollisions(d, catalogue, false, true).errors[0]).toMatch(
      /already exists/,
    )
    expect(checkCollisions(d, catalogue, true, true).errors).toEqual([])
  })

  it('refuses --update on an id that does not exist', () => {
    expect(checkCollisions(draft(), catalogue, true, false).errors[0]).toMatch(
      /not in the committed tree/,
    )
  })

  it('treats a same-type alias clash as an error', () => {
    const d = draft({ aliases: ['USDC.e'] })
    expect(checkCollisions(d, catalogue, false, false).errors.join()).toMatch(
      /collides with token:usdc/,
    )
  })

  it('treats a cross-type alias clash as a warning', () => {
    const d = draft({ aliases: ['aave'] })
    const c = checkCollisions(d, catalogue, false, false)
    expect(c.errors).toEqual([])
    expect(c.warnings.join()).toMatch(/aave/)
  })

  it('flags an id shared with another type and requests crossType', () => {
    const d = draft({
      type: 'brand',
      id: 'arb',
      symbol: undefined,
      name: 'Arbitrum',
    })
    const c = checkCollisions(d, catalogue, false, false)
    expect(c.crossType).toBe(true)
    expect(c.warnings.join()).toMatch(/also exists as/)
  })
})

describe('--update keeps what the draft omits', () => {
  const arb = (over: Record<string, unknown> = {}) =>
    built({
      draft: draft(
        {
          type: 'chain',
          id: 'arb',
          symbol: undefined,
          name: 'Arbitrum One',
          full: undefined,
          ...over,
        },
        true,
      ),
      fullSource: undefined,
      update: true,
      committed: true,
      existingFull: EXISTING_FULL,
      existingMono: EXISTING_MONO,
      existingMeta: {
        name: 'Arbitrum',
        chainId: 42161,
        crossType: true,
        brandColor: '#9dcced',
        aliases: [421613, 421614],
        bundle: true,
      },
    })

  it('a rename-only update keeps chainId, colour, aliases, bundle and both SVGs', () => {
    const b = arb()
    expect(b.metadata).toEqual({
      name: 'Arbitrum One',
      chainId: 42161,
      crossType: true,
      brandColor: '#9dcced',
      aliases: [421613, 421614],
      bundle: true,
    })
    expect(b.fullSvg).toBe(EXISTING_FULL)
    expect(b.monoSvg).toBe(EXISTING_MONO)
    expect(b.monoAutoDerived).toBe(false)
  })

  it('keeps the hand-made mono when only the full art is replaced', () => {
    const b = built({
      draft: draft({ symbol: 'USDC', name: 'USD Coin' }, true),
      update: true,
      committed: true,
      existingFull: EXISTING_FULL,
      existingMono: EXISTING_MONO,
      existingMeta: { symbol: 'USDC', name: 'USD Coin' },
    })
    expect(b.monoSvg).toBe(EXISTING_MONO)
    expect(b.warnings.join()).toMatch(/existing mono was kept/)
  })

  it('re-derives the mono only when asked', () => {
    const b = arb({ deriveMono: true })
    expect(b.monoAutoDerived).toBe(true)
    expect(b.monoSvg).not.toBe(EXISTING_MONO)
    expect(b.monoSvg).toContain('currentColor')
  })
})

describe('re-running a draft', () => {
  const wip = {
    ...catalogue,
    tokens: [...catalogue.tokens, { ...meta('exc'), symbol: 'EXC' }],
  }

  it('stays a create while the icon is only in the working tree', () => {
    const first = built()
    const again = built({ catalogue: wip })
    expect(again.mode).toBe('create')
    expect(again.changeset).toContain('Add Example Coin')
    expect(again).toEqual(first)
  })

  it('refuses --update for an icon that is not committed', () => {
    const r = buildIcon(input({ catalogue: wip, update: true }))
    expect(r.ok ? [] : r.errors.join()).toMatch(/not in the committed tree/)
  })
})

describe('buildIcon', () => {
  it('fits, prefixes and optimises both variants onto the 32 canvas', () => {
    const b = built()
    expect(b.fullSvg).toContain('viewBox="0 0 32 32"')
    expect(b.monoSvg).toContain('currentColor')
    expect(b.fullSvg).not.toContain('<rect')
    expect(b.fixes.join()).toMatch(/source-canvas background/)
    expect(b.fixes.join()).toMatch(/fitted the content bounds/)
  })

  it('flags an auto-derived mono and normalises a provided one', () => {
    expect(built().monoAutoDerived).toBe(true)
    const own = built({
      monoSource:
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path fill="#000" d="M4 6h24v20H4z"/></svg>',
    })
    expect(own.monoAutoDerived).toBe(false)
    expect(own.monoSvg).toContain('currentColor')
    expect(own.monoSvg).not.toContain('#000')
  })

  it('gives a mono source with default black paint a currentColor root fill', () => {
    const own = built({
      monoSource:
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path d="M4 4h24v24H4z"/></svg>',
    })
    expect(own.monoSvg).toContain('currentColor')
  })

  it('takes brandColor from the artwork unless the draft sets one', () => {
    expect(built().metadata.brandColor).toBe('#336699')
    expect(
      built({ draft: draft({ brandColor: '#ff0000' }) }).metadata.brandColor,
    ).toBe('#ff0000')
  })

  it('orders metadata fields like existing assets', () => {
    const b = built({
      draft: draft({ aliases: ['exc2'] }),
    })
    expect(Object.keys(b.metadata)).toEqual([
      'symbol',
      'name',
      'brandColor',
      'aliases',
    ])
  })

  it('writes chain aliases as numbers and keeps chainId before colour', () => {
    const b = built({
      draft: draft({
        type: 'chain',
        id: 'newchain',
        symbol: undefined,
        chainId: 999,
        aliases: ['1000'],
      }),
    })
    expect(b.metadata).toMatchObject({ chainId: 999, aliases: [1000] })
    expect(Object.keys(b.metadata).indexOf('chainId')).toBe(1)
  })

  it('preserves bundle and crossType on update, and falls back to existing aliases', () => {
    const b = built({
      draft: draft({ symbol: 'USDC', name: 'USD Coin' }),
      update: true,
      committed: true,
      fullSource: undefined,
      existingFull: EXISTING_FULL,
      existingMono: EXISTING_MONO,
      existingMeta: {
        symbol: 'USDC',
        name: 'USD Coin',
        crossType: true,
        aliases: ['USDC.e'],
        bundle: true,
      },
    })
    expect(b.metadata).toMatchObject({
      crossType: true,
      aliases: ['USDC.e'],
      bundle: true,
    })
    expect(b.mode).toBe('update')
  })

  it('reports rejected sources instead of building', () => {
    const r = buildIcon(
      input({
        fullSource:
          '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><image href="x.png"/></svg>',
      }),
    )
    expect(r).toMatchObject({ ok: false })
    expect(r.ok ? [] : r.errors.join()).toMatch(/<image>/)
  })

  it('is idempotent: the same input yields byte-identical output', () => {
    expect(built()).toEqual(built())
  })
})

describe('placement', () => {
  const padded = (fill: string) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="20" fill="${fill}"/></svg>`

  it('fits the content bounds, not the padded source canvas', () => {
    const b = built({ fullSource: padded('#336699') })
    expect(b.fullSvg).toMatch(/scale\(\.79\d*\)/)
  })

  it('places a same-canvas mono with the full art so they stay registered', () => {
    const b = built({
      fullSource: padded('#336699'),
      monoSource: padded('#000'),
    })
    const geometry = (svg: string) => svg.replace(/^<svg[^>]*>|<\/svg>$/g, '')
    expect(geometry(b.monoSvg).replace(/ ?fill="[^"]*"/g, '')).toBe(
      geometry(b.fullSvg).replace(/ ?fill="[^"]*"/g, ''),
    )
  })
})

describe('PR body provenance', () => {
  it('does not call a derived mono unaltered', () => {
    const body = renderPrBody(draft(), built())
    expect(body).toMatch(/mono was derived mechanically/)
    expect(body).toMatch(/derivative of the official mark/)
  })

  it('says a supplied mono was recoloured, not derived', () => {
    const mono =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path fill="#000" d="M4 6h24v20H4z"/></svg>'
    const body = renderPrBody(draft(), built({ monoSource: mono }))
    expect(body).toMatch(/mono was supplied/)
    expect(body).not.toMatch(/derived mechanically/)
  })
})

describe('changeset and PR body', () => {
  it('words a token changeset like the retired submit worker', () => {
    expect(formatChangeset(draft(), 'create')).toBe(
      "---\n'@bgd-labs/icons': patch\n'@bgd-labs/icons-react': patch\n---\n\nAdd Example Coin (EXC) token icon.\n",
    )
  })

  it('names non-token types without a symbol', () => {
    expect(
      formatChangeset({ type: 'chain', name: 'Base' }, 'update'),
    ).toContain('Update Base chain icon.')
  })

  it('renders sources, the mono warning and the attestation', () => {
    const d = draft({
      sources: [{ url: 'https://example.com/kit', note: 'press | kit' }],
    })
    const body = renderPrBody(d, built({ draft: d }))
    expect(body).toContain('| https://example.com/kit | press \\| kit |')
    expect(body).toContain('monoAutoDerived: true')
    expect(body).toContain('derived mechanically')
    expect(body).not.toContain('not traced, redrawn, or altered')
    expect(body).toContain('Attestation (maintainer)')
    expect(body).toContain('`exc`')
  })
})
