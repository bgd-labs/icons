// Pure helpers for token contract addresses: validation, collision detection,
// deterministic merging, and mapping @aave-dao/aave-address-book tokenlist
// entries to canonical token ids.

export const NATIVE_TOKEN_ADDRESS = '0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee'

export const VALID_CHAIN_ID_KEY = /^[1-9]\d*$/
export const VALID_LOWERCASE_ADDRESS = /^0x[0-9a-f]{40}$/

/** Chain id (as a string key) -> lowercase contract addresses. */
export type TokenAddresses = Record<string, string[]>

export interface NormalizedAddressRecord {
  chainId: number
  address: string
}

export interface AddressCollision {
  chainId: number
  address: string
  kept: { id: string }
  dropped: { id: string }
}

export interface TokenlistEntry {
  chainId: number
  address: string
  symbol: string
  name?: string
  tags?: string[]
  logoURI?: string
}

export interface TokenlistSyncResult {
  /** Token id -> normalized address records discovered from the tokenlist. */
  byTokenId: Map<string, NormalizedAddressRecord[]>
  /** Underlying tokens that did not resolve to any asset in assets/tokens/. */
  unmatchedUnderlyings: Array<{
    chainId: number
    address: string
    symbol: string
    name?: string
  }>
  matchedCount: number
}

// Known symbol-to-canonical overrides for bridged or non-ASCII symbols in
// Aave's tokenlist whose ASCII-normalised form wouldn't hit our aliases alone.
const SYMBOL_FALLBACK_OVERRIDES: Record<string, string> = {
  'usd₮': 'usdt',
  'usd₮0': 'usdt0',
  wpol: 'matic',
  wxpl: 'xpl',
}

// Standard ERC-7528 native currency sentinel mapped per chain to the native
// gas token icon in assets/tokens/. Only chains whose native token exists in
// assets/tokens/ are seeded.
export const NATIVE_TOKEN_BY_CHAIN: Record<number, string> = {
  1: 'eth', // Ethereum
  10: 'eth', // OP Mainnet
  56: 'bnb', // BNB Smart Chain
  100: 'xdai', // Gnosis
  137: 'matic', // Polygon
  146: 'ws', // Sonic (wS shares the Sonic glyph)
  250: 'ftm', // Fantom
  324: 'eth', // zkSync Era
  1101: 'eth', // Polygon zkEVM
  1868: 'eth', // Soneium
  4326: 'eth', // MegaETH
  5000: 'mnt', // Mantle
  8453: 'eth', // Base
  9745: 'xpl', // Plasma
  42161: 'eth', // Arbitrum
  43114: 'avax', // Avalanche
  57073: 'eth', // Ink
  59144: 'eth', // Linea
  60808: 'eth', // BOB
  534352: 'eth', // Scroll
  1666600000: 'one', // Harmony One
}

/**
 * Validates the `addresses` field of a token metadata JSON file.
 * Returns human-readable error strings (empty when valid).
 */
export function validateTokenAddresses(raw: unknown): string[] {
  const errors: string[] = []
  if (raw === undefined) return errors
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return ['"addresses" must be an object keyed by numeric chainId']
  }

  for (const [chainKey, list] of Object.entries(
    raw as Record<string, unknown>,
  )) {
    if (!VALID_CHAIN_ID_KEY.test(chainKey)) {
      errors.push(
        `addresses["${chainKey}"]: chain key must be a positive integer string`,
      )
      continue
    }
    if (!Array.isArray(list) || list.length === 0) {
      errors.push(
        `addresses["${chainKey}"]: must be a non-empty array of addresses`,
      )
      continue
    }

    const seenInChain = new Set<string>()
    for (let i = 0; i < list.length; i++) {
      const loc = `addresses["${chainKey}"][${i}]`

      const address: unknown = list[i]
      if (
        typeof address !== 'string' ||
        !VALID_LOWERCASE_ADDRESS.test(address)
      ) {
        errors.push(
          `${loc}: invalid address "${String(address)}" (must be lowercase 0x followed by 40 hex chars)`,
        )
        continue
      }

      if (seenInChain.has(address)) {
        errors.push(
          `${loc}: duplicate address "${address}" on chain ${chainKey}`,
        )
      } else {
        seenInChain.add(address)
      }
    }
  }

  return errors
}

export function flattenTokenAddresses(
  addresses: TokenAddresses | undefined,
): NormalizedAddressRecord[] {
  if (!addresses) return []
  const out: NormalizedAddressRecord[] = []
  const chainKeys = Object.keys(addresses).sort((a, b) => Number(a) - Number(b))
  for (const chainKey of chainKeys) {
    const chainId = Number(chainKey)
    for (const entry of addresses[chainKey] ?? []) {
      out.push({ chainId, address: entry })
    }
  }
  return out
}

/**
 * Checks that every (chainId, address) across all tokens is claimed at most once.
 */
export function checkAddressCollisions(
  tokens: readonly { id: string; addresses?: TokenAddresses }[],
): AddressCollision[] {
  const owners = new Map<string, { id: string }>()
  const collisions: AddressCollision[] = []

  for (const token of tokens) {
    for (const rec of flattenTokenAddresses(token.addresses)) {
      const key = `${rec.chainId}:${rec.address}`
      const prior = owners.get(key)
      if (prior) {
        collisions.push({
          chainId: rec.chainId,
          address: rec.address,
          kept: prior,
          dropped: { id: token.id },
        })
      } else {
        owners.set(key, { id: token.id })
      }
    }
  }

  return collisions
}

/**
 * Deterministically merges incoming address records into an existing
 * TokenAddresses map. Existing manual entries win on conflict for the same
 * (chainId, address), and output keys/entries are canonically sorted.
 */
export function mergeTokenAddresses(
  existing: TokenAddresses | undefined,
  incoming: readonly NormalizedAddressRecord[],
): TokenAddresses {
  const byChain = new Map<number, Set<string>>()

  const put = (chainId: number, address: string) => {
    const lower = address.toLowerCase()
    if (!VALID_LOWERCASE_ADDRESS.test(lower)) return
    let chain = byChain.get(chainId)
    if (!chain) {
      chain = new Set()
      byChain.set(chainId, chain)
    }
    chain.add(lower)
  }

  for (const rec of flattenTokenAddresses(existing))
    put(rec.chainId, rec.address)
  for (const rec of incoming) put(rec.chainId, rec.address)

  const result: TokenAddresses = {}
  const sortedChains = [...byChain.keys()].sort((a, b) => a - b)
  for (const chainId of sortedChains) {
    const entries = [...byChain.get(chainId)!].sort()
    if (entries.length > 0) {
      result[String(chainId)] = entries
    }
  }
  return result
}

function logoUriBasename(logoURI: string | undefined): string | null {
  if (!logoURI) return null
  const file = logoURI.split('/').pop()
  if (!file || !file.endsWith('.svg')) return null
  return file.slice(0, -4)
}

function resolveUnderlyingTokenId(
  entry: TokenlistEntry,
  resolveTokenId: (input: string) => string | null,
): string | null {
  // 1. Direct symbol lookup via our core identity resolver.
  const direct = resolveTokenId(entry.symbol)
  if (direct) return direct

  // 2. Known bridged/unicode symbol overrides (e.g. USD₮, WPOL, WXPL).
  const override = SYMBOL_FALLBACK_OVERRIDES[entry.symbol.toLowerCase()]
  if (override) {
    const hit = resolveTokenId(override)
    if (hit) return hit
  }

  // 3. Stripping common chain-bridge suffixes like ".e" or "m." (e.g. AAVE.e, DAI.e, m.DAI).
  const stripped = entry.symbol.replace(/^m\./i, '').replace(/\.e$/i, '')
  if (stripped !== entry.symbol) {
    const hit = resolveTokenId(stripped)
    if (hit) return hit
  }

  // 4. Fallback to the tokenlist's own logoURI filename when it maps to a known token.
  // Skip generic LP/pool names that point to a single token ambiguously (e.g. UNI-V2 -> uni).
  if (!entry.symbol.startsWith('UNI-V2')) {
    const base = logoUriBasename(entry.logoURI)
    if (base) {
      const hit = resolveTokenId(base)
      if (hit) return hit
    }
  }

  return null
}

/**
 * Maps the underlying tokens in `@aave-dao/aave-address-book/tokenlist` onto
 * canonical token ids. Derived entries (aTokens, stataTokens, staked tokens)
 * are skipped: the library has no icons for them.
 */
export function parseTokenlistAddresses(
  entries: readonly TokenlistEntry[],
  resolveTokenId: (input: string) => string | null,
): TokenlistSyncResult {
  const byTokenId = new Map<string, NormalizedAddressRecord[]>()
  const unmatchedUnderlyings: TokenlistSyncResult['unmatchedUnderlyings'] = []

  const pushRecord = (tokenId: string, rec: NormalizedAddressRecord) => {
    let list = byTokenId.get(tokenId)
    if (!list) {
      list = []
      byTokenId.set(tokenId, list)
    }
    list.push(rec)
  }

  let matchedCount = 0

  for (const entry of entries) {
    if (!entry.tags?.includes('underlying')) continue

    const addr = entry.address.toLowerCase()
    const tokenId = resolveUnderlyingTokenId(entry, resolveTokenId)
    if (!tokenId) {
      unmatchedUnderlyings.push({
        chainId: entry.chainId,
        address: addr,
        symbol: entry.symbol,
        name: entry.name,
      })
      continue
    }
    pushRecord(tokenId, { chainId: entry.chainId, address: addr })
    matchedCount++
  }

  return {
    byTokenId,
    unmatchedUnderlyings,
    matchedCount,
  }
}
