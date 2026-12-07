import { describe, expect, it } from 'vitest'
import {
  checkAddressCollisions,
  flattenTokenAddresses,
  mergeTokenAddresses,
  parseTokenlistAddresses,
  validateTokenAddresses,
  type TokenlistEntry,
} from './addresses'

const USDC = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48'
const AUSDC = '0x98c23e9d8f34fefb1b7bd6a91b7ff122f4e16f5c'
const WAUSDC = '0xd4fa2d31b7968e448877f69a96de69f5de8cd23e'
const GHO = '0x40d16fc0246ad3160ccc09b8d0d3a2cd28ae6c2f'
const STKGHO = '0x4f827a63755855cdf3e8f3bcd20265c833f15033'

describe('validateTokenAddresses', () => {
  it('accepts valid lowercase addresses', () => {
    expect(
      validateTokenAddresses({ '1': [USDC, AUSDC], '10': [USDC] }),
    ).toEqual([])
  })

  it('rejects uppercase/checksummed hex, bad chain keys, objects, and duplicates', () => {
    const errs = validateTokenAddresses({
      '0': [USDC],
      eth: [USDC],
      '1': [
        '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
        USDC,
        USDC,
        // The removed framed-address form is no longer valid.
        { address: AUSDC, frame: 'a' },
      ],
    })
    expect(errs.some((e) => e.includes('addresses["0"]'))).toBe(true)
    expect(errs.some((e) => e.includes('addresses["eth"]'))).toBe(true)
    expect(errs.some((e) => e.includes('must be lowercase 0x'))).toBe(true)
    expect(errs.some((e) => e.includes('duplicate address'))).toBe(true)
    expect(errs.some((e) => e.includes('[object Object]'))).toBe(true)
  })
})

describe('checkAddressCollisions', () => {
  it('detects the same (chainId, address) claimed by two tokens', () => {
    const collisions = checkAddressCollisions([
      { id: 'usdc', addresses: { '1': [USDC] } },
      { id: 'usdt', addresses: { '1': [USDC] } },
    ])
    expect(collisions).toEqual([
      {
        chainId: 1,
        address: USDC,
        kept: { id: 'usdc' },
        dropped: { id: 'usdt' },
      },
    ])
  })

  it('allows the same address on different chains', () => {
    const collisions = checkAddressCollisions([
      { id: 'usdc', addresses: { '1': [USDC] } },
      { id: 'usdc2', addresses: { '10': [USDC] } },
    ])
    expect(collisions).toEqual([])
  })
})

describe('mergeTokenAddresses', () => {
  it('lowercases, dedupes and sorts chains and entries canonically', () => {
    const merged = mergeTokenAddresses({ '10': [USDC], '1': [WAUSDC] }, [
      { chainId: 1, address: WAUSDC.toUpperCase().replace('0X', '0x') },
      { chainId: 1, address: USDC },
      { chainId: 8453, address: GHO },
    ])
    expect(Object.keys(merged)).toEqual(['1', '10', '8453'])
    expect(merged['1']).toEqual([USDC, WAUSDC])
    expect(flattenTokenAddresses(merged)).toHaveLength(4)
  })
})

describe('parseTokenlistAddresses', () => {
  it('records underlying tokens and skips derived ones', () => {
    const entries: TokenlistEntry[] = [
      {
        chainId: 1,
        address: USDC.toUpperCase().replace('0X', '0x'),
        symbol: 'USDC',
        tags: ['underlying'],
      },
      {
        chainId: 1,
        address: AUSDC,
        symbol: 'aEthUSDC',
        tags: ['aTokenV3', 'aaveV3'],
      },
      {
        chainId: 1,
        address: WAUSDC,
        symbol: 'waEthUSDC',
        tags: ['aaveV3', 'stataToken'],
      },
      { chainId: 1, address: GHO, symbol: 'GHO', tags: ['underlying'] },
      { chainId: 1, address: STKGHO, symbol: 'stkGHO.v1', tags: ['uStkToken'] },
      {
        chainId: 1,
        address: '0x0000000000000000000000000000000000000001',
        symbol: 'USD₮',
        tags: ['underlying'],
      },
      {
        chainId: 1,
        address: '0x0000000000000000000000000000000000000002',
        symbol: 'UNKNOWN',
        tags: ['underlying'],
      },
    ]

    const known: Record<string, string> = {
      usdc: 'usdc',
      gho: 'gho',
      usdt: 'usdt',
    }
    const res = parseTokenlistAddresses(
      entries,
      (s) => known[s.toLowerCase()] ?? null,
    )

    expect(res.matchedCount).toBe(3)
    expect(res.unmatchedUnderlyings).toHaveLength(1)
    expect(res.byTokenId.get('usdc')).toEqual([{ chainId: 1, address: USDC }])
    expect(res.byTokenId.get('gho')).toEqual([{ chainId: 1, address: GHO }])
    expect(res.byTokenId.get('usdt')).toEqual([
      { chainId: 1, address: '0x0000000000000000000000000000000000000001' },
    ])
  })
})
