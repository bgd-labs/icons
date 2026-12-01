import { describe, expect, it } from 'vitest'
import {
  DEFAULT_CDN_BASE_URL,
  NATIVE_TOKEN_ADDRESS,
  brandIconUrl,
  chainIconUrl,
  symbolIconUrl,
  tokenIconUrl,
} from '../cdn'

const USDC_EIP55 = '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48'
const USDC_LOWER = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48'

describe('@bgd-labs/icons/cdn', () => {
  it('builds canonical lowercase token URLs for svg, mono svg, and png', () => {
    expect(tokenIconUrl(1, USDC_EIP55)).toBe(
      `${DEFAULT_CDN_BASE_URL}/tokens/1/${USDC_LOWER}.svg`,
    )
    expect(tokenIconUrl('8453', USDC_EIP55, { format: 'png' })).toBe(
      `${DEFAULT_CDN_BASE_URL}/tokens/8453/${USDC_LOWER}.png`,
    )
    expect(tokenIconUrl(1, NATIVE_TOKEN_ADDRESS, { mono: true })).toBe(
      `${DEFAULT_CDN_BASE_URL}/tokens/1/${NATIVE_TOKEN_ADDRESS}_mono.svg`,
    )
    expect(
      tokenIconUrl(1, USDC_EIP55, {
        baseUrl: 'https://assets.example.com/v1/',
      }),
    ).toBe(`https://assets.example.com/v1/tokens/1/${USDC_LOWER}.svg`)
  })

  it('rejects mono with png and rejects invalid or path-traversal inputs', () => {
    expect(
      tokenIconUrl(1, USDC_EIP55, { format: 'png', mono: true }),
    ).toBeNull()
    expect(tokenIconUrl(0, USDC_EIP55)).toBeNull()
    expect(tokenIconUrl(-1, USDC_EIP55)).toBeNull()
    expect(tokenIconUrl(1.5, USDC_EIP55)).toBeNull()
    expect(tokenIconUrl('1/../etc', USDC_EIP55)).toBeNull()
    expect(tokenIconUrl(1, '0x1234')).toBeNull()
    expect(tokenIconUrl(1, `../${USDC_LOWER}`)).toBeNull()
    expect(tokenIconUrl(1, USDC_EIP55, { baseUrl: '   ' })).toBeNull()
  })

  it('builds chain URLs for numeric chainIds (incl. testnets) and canonical slugs', () => {
    expect(chainIconUrl(1)).toBe(`${DEFAULT_CDN_BASE_URL}/chains/1.svg`)
    expect(chainIconUrl(11155111, { format: 'png' })).toBe(
      `${DEFAULT_CDN_BASE_URL}/chains/11155111.png`,
    )
    expect(chainIconUrl('Ethereum', { mono: true })).toBe(
      `${DEFAULT_CDN_BASE_URL}/chains/ethereum_mono.svg`,
    )
    expect(chainIconUrl('../etc/passwd')).toBeNull()
    expect(chainIconUrl(0)).toBeNull()
  })

  it('builds symbol and brand fallback URLs and rejects unsafe slugs', () => {
    expect(symbolIconUrl('USDC')).toBe(
      `${DEFAULT_CDN_BASE_URL}/symbols/usdc.svg`,
    )
    expect(symbolIconUrl('usdc', { format: 'png' })).toBe(
      `${DEFAULT_CDN_BASE_URL}/symbols/usdc.png`,
    )
    expect(brandIconUrl('aave', { mono: true })).toBe(
      `${DEFAULT_CDN_BASE_URL}/brands/aave_mono.svg`,
    )
    expect(symbolIconUrl('usdc/../../secret')).toBeNull()
    expect(brandIconUrl('aave?x=1')).toBeNull()
  })
})
