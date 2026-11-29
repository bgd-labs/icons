import { describe, expect, it } from 'vitest'
import manifestJson from '../../catalogue/v1/manifest.json'
import pkg from '../../package.json'
import { parseCatalogue } from '../catalogue'
import { META } from '../generated/meta'
import { resolve } from '../resolve'

// The manifest is produced by `pnpm generate` (a build dependency of every
// test run via turbo); reading the real file proves the published artifact
// round-trips, not a hand-built fixture.
const catalogue = parseCatalogue(manifestJson)!

describe('parseCatalogue: real manifest', () => {
  it('is published as format 1 at catalogue/v1, the path installed readers request', () => {
    expect(manifestJson.format).toBe(1)
  })

  it('parses and carries the package version', () => {
    expect(catalogue).not.toBeNull()
    expect(catalogue.version).toBe(pkg.version)
  })

  it('resolves canonical ids to their type and svg path', () => {
    const hit = catalogue.resolve('eth')
    expect(hit).toEqual({ id: 'eth', type: 'token' })
    expect(catalogue.svgPath(hit!, 'full')).toBe('tokens/eth_full.svg')
    expect(catalogue.svgPath(hit!, 'mono')).toBe('tokens/eth_mono.svg')
  })

  it('answers every id, symbol and chain id like the bundled resolver', () => {
    for (const meta of Object.values(META)) {
      const inputs: (string | number)[] = [meta.id]
      if (meta.symbol) inputs.push(meta.symbol)
      if (meta.chainId !== undefined) inputs.push(meta.chainId)
      for (const input of inputs) {
        expect(catalogue.resolve(input)).toEqual(resolve(input))
        expect(catalogue.resolve(input, { type: meta.type })).toEqual(
          resolve(input, { type: meta.type }),
        )
      }
    }
  })

  it('resolves numeric chain ids', () => {
    const chain = Object.values(META).find((m) => m.chainId !== undefined)!
    expect(catalogue.resolve(chain.chainId!, { type: 'chain' })).toEqual({
      id: chain.id,
      type: 'chain',
    })
  })

  it('resolves authored aliases like the bundled resolver', () => {
    // 'wbnb' is the documented alias of the bnb asset (see CONTEXT.md).
    expect(catalogue.resolve('wbnb')).toEqual(resolve('wbnb'))
  })

  it('keeps token-first precedence for untyped lookups', () => {
    const shared = Object.values(META).filter(
      (m) => m.type !== 'token' && resolve(m.id)?.type === 'token',
    )
    for (const m of shared) {
      expect(catalogue.resolve(m.id)?.type).toBe('token')
      expect(catalogue.resolve(m.id, { type: m.type })).toEqual({
        id: m.id,
        type: m.type,
      })
    }
  })

  it('returns metadata for a hit', () => {
    const hit = catalogue.resolve('eth')!
    expect(catalogue.getMeta(hit)).toEqual(META['token:eth'])
  })

  it('misses unknown input and unknown types', () => {
    expect(catalogue.resolve('definitely-not-an-icon-xyz')).toBeNull()
    expect(
      catalogue.resolve('eth', { type: 'tokens' as unknown as 'token' }),
    ).toBeNull()
  })

  it.each(['constructor', '__proto__', 'toString', 'hasOwnProperty'])(
    'misses the Object.prototype key %s',
    (key) => {
      expect(catalogue.resolve(key)).toBeNull()
      expect(catalogue.resolve(key, { type: 'token' })).toBeNull()
      expect(
        catalogue.resolve('eth', { type: key as unknown as 'token' }),
      ).toBeNull()
    },
  )
})

describe('parseCatalogue: boundary', () => {
  const tables = { token: '', chain: '', brand: '' }
  const valid = { format: 1, version: '1.2.3', meta: tables, aliases: tables }

  it('treats an id that could escape its directory as a miss', () => {
    const hostile = parseCatalogue({
      ...valid,
      aliases: { ...tables, token: '../evil\x1Fevil' },
    })!
    expect(hostile.resolve('evil', { type: 'token' })).toBeNull()
    expect(hostile.resolve('../evil', { type: 'token' })).toBeNull()
  })

  it('accepts a minimal valid manifest', () => {
    expect(parseCatalogue(valid)?.resolve('eth')).toBeNull()
  })

  it.each([
    ['null', null],
    ['a string', 'manifest'],
    ['a wrong format', { ...valid, format: 2 }],
    ['a missing format', { ...valid, format: undefined }],
    ['a missing version', { ...valid, version: undefined }],
    ['missing meta', { ...valid, meta: undefined }],
    [
      'a meta table that is not a string',
      { ...valid, meta: { ...tables, token: 1 } },
    ],
    ['a missing alias table', { ...valid, aliases: { token: '', chain: '' } }],
  ])('rejects %s', (_name, input) => {
    expect(parseCatalogue(input)).toBeNull()
  })
})
