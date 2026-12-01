// Pure URL builders for the static, zero-dependency @bgd-labs/icons CDN
// (default: https://icons.bgdlabs.com/v1).
//
// Validates every path segment at the boundary so untrusted addresses, chain
// IDs, or symbols can never produce path-traversal or malformed URLs.

export const DEFAULT_CDN_BASE_URL = 'https://icons.bgdlabs.com/v1'

/** ERC-7528 sentinel address for a chain's native gas token (ETH, AVAX, POL…). */
export const NATIVE_TOKEN_ADDRESS = '0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee'

export type CdnFormat = 'svg' | 'png'

export interface CdnUrlOptions {
  /** Base URL of the v1 CDN root. Defaults to `https://icons.bgdlabs.com/v1`. */
  baseUrl?: string
  /** Image format: `'svg'` (default, scalable) or `'png'` (256x256 raster). */
  format?: CdnFormat
  /**
   * Request the `currentColor` monochrome SVG (`*_mono.svg`).
   * Only available when `format` is `'svg'`; returns `null` if combined with `'png'`.
   */
  mono?: boolean
}

const CHAIN_ID_RE = /^[1-9]\d*$/
const HEX_ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/
const ASSET_ID_RE = /^[a-z0-9]+$/

function normalizeBaseUrl(baseUrl: string | undefined): string | null {
  const raw = (baseUrl ?? DEFAULT_CDN_BASE_URL).trim().replace(/\/+$/, '')
  return raw.length > 0 ? raw : null
}

function normalizeChainId(chainId: number | string): string | null {
  if (typeof chainId === 'number') {
    return Number.isSafeInteger(chainId) && chainId > 0 ? String(chainId) : null
  }
  const trimmed = chainId.trim()
  return CHAIN_ID_RE.test(trimmed) ? trimmed : null
}

function extensionFor(options: CdnUrlOptions | undefined): string | null {
  const format = options?.format ?? 'svg'
  const mono = options?.mono === true
  if (format === 'png') {
    return mono ? null : '.png'
  }
  if (format === 'svg') {
    return mono ? '_mono.svg' : '.svg'
  }
  return null
}

/**
 * Builds the CDN URL for a token identified by `(chainId, address)`.
 * Normalizes `address` to lowercase `0x…`. Returns `null` for invalid inputs.
 */
export function tokenIconUrl(
  chainId: number | string,
  address: string,
  options?: CdnUrlOptions,
): string | null {
  const base = normalizeBaseUrl(options?.baseUrl)
  const cid = normalizeChainId(chainId)
  const ext = extensionFor(options)
  if (!base || !cid || !ext || typeof address !== 'string') return null

  const trimmed = address.trim()
  if (!HEX_ADDRESS_RE.test(trimmed)) return null

  return `${base}/tokens/${cid}/${trimmed.toLowerCase()}${ext}`
}

/**
 * Builds the CDN URL for a chain identified by numeric `chainId` (mainnet or
 * supported testnet) or canonical chain id slug (e.g. `'ethereum'`, `'base'`).
 * Returns `null` for invalid inputs.
 */
export function chainIconUrl(
  chainIdOrSlug: number | string,
  options?: CdnUrlOptions,
): string | null {
  const base = normalizeBaseUrl(options?.baseUrl)
  const ext = extensionFor(options)
  if (!base || !ext) return null

  const numeric = normalizeChainId(chainIdOrSlug)
  if (numeric) return `${base}/chains/${numeric}${ext}`

  if (typeof chainIdOrSlug === 'string') {
    const slug = chainIdOrSlug.trim().toLowerCase()
    if (ASSET_ID_RE.test(slug)) {
      return `${base}/chains/${slug}${ext}`
    }
  }
  return null
}

/**
 * Builds the CDN URL for a token by canonical id (e.g. `'usdc'`, `'eth'`).
 * Prefer `tokenIconUrl(chainId, address)` whenever an on-chain address is known.
 */
export function symbolIconUrl(
  id: string,
  options?: CdnUrlOptions,
): string | null {
  const base = normalizeBaseUrl(options?.baseUrl)
  const ext = extensionFor(options)
  if (!base || !ext || typeof id !== 'string') return null

  const slug = id.trim().toLowerCase()
  if (!ASSET_ID_RE.test(slug)) return null
  return `${base}/symbols/${slug}${ext}`
}

/**
 * Builds the CDN URL for a brand by canonical id (e.g. `'aave'`, `'bgd'`).
 */
export function brandIconUrl(
  id: string,
  options?: CdnUrlOptions,
): string | null {
  const base = normalizeBaseUrl(options?.baseUrl)
  const ext = extensionFor(options)
  if (!base || !ext || typeof id !== 'string') return null

  const slug = id.trim().toLowerCase()
  if (!ASSET_ID_RE.test(slug)) return null
  return `${base}/brands/${slug}${ext}`
}
