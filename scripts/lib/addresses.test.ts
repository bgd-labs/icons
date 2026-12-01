import { describe, expect, it } from 'vitest'
import {
  checkAddressCollisions,
  flattenTokenAddresses,
  mergeTokenAddresses,
  parseTokenlistAddresses,
  validateTokenAddresses,
  type TokenlistEntry,
} from './addresses'

const FRAMES = new Set(['a', 'stk', 'stkwa', 'wa'])
const USDC = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48'
const AUSDC = '0x98c23e9d8f34fefb1b7bd6a91b7ff122f4e16f5c'
const WAUSDC = '0xd4fa2d31b7968e448877f69a96de69f5de8cd23e'
const STKWAUSDC = '0x6bf183243fdd1e306ad2c4450bc7dcf6f0bf8aa6'
const GHO = '0x40d16fc0246ad3160ccc09b8d0d3a2cd28ae6c2f'
const STKGHO = '0x4f827a63755855cdf3e8f3bcd20265c833f15033'

describe('validateTokenAddresses', () => {
  it('accepts valid lowercase addresses and known frames', () => {
    const errs = validateTokenAddresses(
      {
        '1': [
          USDC,
          { address: AUSDC, frame: 'a' },
          { address: WAUSDC, frame: 'wa' },
          { address: STKWAUSDC, frame: 'stkwa' },
        ],
      },
      FRAMES,
    )
    expect(errs).toEqual([])
  })

  it('rejects uppercase/checksummed hex, bad chain keys, unknown frames, and duplicates', () => {
    const errs = validateTokenAddresses(
      {
        '0': [USDC],
        eth: [USDC],
        '1': [
          '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
          USDC,
          USDC,
          { address: AUSDC, frame: 'unknown', extra: true },
        ],
      },
      FRAMES,
    )
    expect(errs.some((e) => e.includes('addresses["0"]'))).toBe(true)
    expect(errs.some((e) => e.includes('addresses["eth"]'))).toBe(true)
    expect(errs.some((e) => e.includes('must be lowercase 0x'))).toBe(true)
    expect(errs.some((e) => e.includes('duplicate address'))).toBe(true)
    expect(errs.some((e) => e.includes('invalid frame'))).toBe(true)
    expect(errs.some((e) => e.includes('unknown field "extra"'))).toBe(true)
  })
})

describe('checkAddressCollisions', () => {
  it('detects the same (chainId, address) claimed by two tokens', () => {
    const collisions = checkAddressCollisions([
      { id: 'usdc', addresses: { '1': [USDC] } },
      { id: 'usdt', addresses: { '1': [{ address: USDC, frame: 'a' }] } },
    ])
    expect(collisions).toEqual([
      {
        chainId: 1,
        address: USDC,
        kept: { id: 'usdc', frame: undefined },
        dropped: { id: 'usdt', frame: 'a' },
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
  it('preserves existing manual entries and sorts chains and entries canonically', () => {
    const merged = mergeTokenAddresses(
      { '10': [USDC], '1': [{ address: AUSDC, frame: 'wa' }] },
      [
        { chainId: 1, address: AUSDC.toUpperCase(), frame: 'a' },
        { chainId: 1, address: USDC },
        { chainId: 8453, address: WAUSDC, frame: 'wa' },
      ],
    )
    expect(Object.keys(merged)).toEqual(['1', '10', '8453'])
    expect(merged['1']).toEqual([
      USDC,
      { address: AUSDC, frame: 'wa' }, // existing frame preserved
    ])
    expect(flattenTokenAddresses(merged)).toHaveLength(4)
  })
})

describe('parseTokenlistAddresses', () => {
  it('resolves underlying, aToken, waToken, 2-hop stkwa, and stk tokens', () => {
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
        extensions: { underlying: USDC },
      },
      {
        chainId: 1,
        address: WAUSDC,
        symbol: 'waEthUSDC',
        tags: ['aaveV3', 'stataToken'],
        extensions: { underlying: USDC },
      },
      {
        chainId: 1,
        address: STKWAUSDC,
        symbol: 'stkwaEthUSDC.v1',
        tags: ['uStkToken'],
        extensions: { underlying: WAUSDC },
      },
      {
        chainId: 1,
        address: GHO,
        symbol: 'GHO',
        tags: ['underlying'],
      },
      {
        chainId: 1,
        address: STKGHO,
        symbol: 'stkGHO.v1',
        tags: ['uStkToken'],
        extensions: { underlying: GHO },
      },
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

    expect(res.matchedCount).toBe(7)
    expect(res.unmatchedUnderlyings).toHaveLength(1)
    expect(res.byTokenId.get('usdc')).toEqual([
      { chainId: 1, address: USDC },
      { chainId: 1, address: AUSDC, frame: 'a' },
      { chainId: 1, address: WAUSDC, frame: 'wa' },
      { chainId: 1, address: STKWAUSDC, frame: 'stkwa' },
    ])
    expect(res.byTokenId.get('gho')).toEqual([
      { chainId: 1, address: GHO },
      { chainId: 1, address: STKGHO, frame: 'stk' },
    ])
    expect(res.byTokenId.get('usdt')).toEqual([
      { chainId: 1, address: '0x0000000000000000000000000000000000000001' },
    ])
  })
})
