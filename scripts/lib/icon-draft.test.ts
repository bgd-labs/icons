import { describe, expect, it } from 'vitest'
import { deriveTokenId, parseDraft } from './icon-draft.ts'

const base = {
  type: 'token',
  name: 'Example',
  symbol: 'EX',
  full: 'ex.svg',
  sources: [{ url: 'https://example.com/kit' }],
}

function errorsOf(raw: unknown): string[] {
  const r = parseDraft(raw)
  if (r.ok) throw new Error('expected the draft to be rejected')
  return r.errors
}

describe('deriveTokenId', () => {
  it.each([
    ['PT-eUSDe', 'pteusde'],
    ['USDC.e', 'usdce'],
    ['wstETH', 'wsteth'],
  ])('%s -> %s', (symbol, id) => {
    expect(deriveTokenId(symbol)).toBe(id)
  })
})

describe('parseDraft', () => {
  it('derives a token id from the symbol', () => {
    const r = parseDraft({ ...base, symbol: 'PT-eUSDe' })
    expect(r).toMatchObject({ ok: true, value: { id: 'pteusde' } })
  })

  it('requires an explicit id for chains and brands', () => {
    expect(errorsOf({ ...base, type: 'chain', symbol: undefined })).toContain(
      'id is required for chains (^[a-z0-9]+$)',
    )
    expect(errorsOf({ ...base, type: 'brand', symbol: undefined })).toContain(
      'id is required for brands (^[a-z0-9]+$)',
    )
  })

  it('rejects ids outside ^[a-z0-9]+$', () => {
    const e = errorsOf({
      type: 'brand',
      id: 'My-Brand',
      name: 'x',
      full: 'a.svg',
      sources: base.sources,
    })
    expect(e.join()).toMatch(/must match \^\[a-z0-9\]\+\$/)
  })

  it('accepts a chain with numeric aliases and keeps them numeric', () => {
    const r = parseDraft({
      type: 'chain',
      id: 'base',
      name: 'Base',
      chainId: 8453,
      aliases: [84532, 'base-mainnet'],
      full: 'a.svg',
      sources: base.sources,
    })
    expect(r).toMatchObject({
      ok: true,
      value: { chainId: 8453, aliases: [84532, 'base-mainnet'] },
    })
  })

  it('rejects numeric aliases on tokens', () => {
    expect(errorsOf({ ...base, aliases: [1] }).join()).toMatch(/aliases\[0\]/)
  })

  it('rejects fields that belong to another type, and unknown fields', () => {
    const e = errorsOf({ ...base, chainId: 1, extra: true })
    expect(e).toContain('chainId is only valid for chains')
    expect(e).toContain('unknown field "extra"')
  })

  it('lowercases brandColor and rejects non-hex values', () => {
    expect(parseDraft({ ...base, brandColor: '#ABCDEF' })).toMatchObject({
      value: { brandColor: '#abcdef' },
    })
    expect(errorsOf({ ...base, brandColor: 'red' })).toContain(
      'brandColor must be #rgb or #rrggbb',
    )
  })

  it('requires at least one http(s) source for provenance', () => {
    expect(errorsOf({ ...base, sources: [] }).join()).toMatch(/at least one/)
    expect(
      errorsOf({ ...base, sources: [{ url: 'file:///etc/passwd' }] }).join(),
    ).toMatch(/http\(s\)/)
  })

  it('dedupes aliases', () => {
    expect(parseDraft({ ...base, aliases: ['a', 'a'] })).toMatchObject({
      value: { aliases: ['a'] },
    })
  })

  it('rejects non-objects', () => {
    expect(errorsOf(null)).toEqual(['draft must be a JSON object'])
  })

  describe('on --update', () => {
    it('accepts a draft without full', () => {
      const { full: _full, ...noFull } = base
      expect(parseDraft(noFull).ok).toBe(false)
      expect(parseDraft(noFull, { update: true }).ok).toBe(true)
    })

    it('accepts an explicit-id token without a symbol', () => {
      const { symbol: _symbol, full: _full, ...rest } = base
      expect(parseDraft({ ...rest, id: 'ex' }, { update: true }).ok).toBe(true)
      expect(parseDraft({ ...rest, id: 'ex' }).ok).toBe(false)
    })

    it('allows deriveMono only on update and not with mono', () => {
      expect(errorsOf({ ...base, deriveMono: true }).join()).toMatch(
        /only valid with --update/,
      )
      expect(
        parseDraft({ ...base, deriveMono: true }, { update: true }).ok,
      ).toBe(true)
      const r = parseDraft(
        { ...base, deriveMono: true, mono: 'm.svg' },
        { update: true },
      )
      expect(r.ok ? [] : r.errors.join()).toMatch(/mutually exclusive/)
    })
  })
})
