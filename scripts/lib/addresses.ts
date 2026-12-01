// Pure helpers for token contract addresses: validation, collision detection,
// deterministic merging, and mapping @bgd-labs/aave-address-book tokenlist
// entries to canonical token ids + frame overlays.

export const NATIVE_TOKEN_ADDRESS = '0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee'

export const VALID_CHAIN_ID_KEY = /^[1-9]\d*$/
export const VALID_LOWERCASE_ADDRESS = /^0x[0-9a-f]{40}$/

export type TokenAddressEntry =
  | string
  | {
      address: string
      frame: string
    }

export type TokenAddresses = Record<string, TokenAddressEntry[]>

export interface NormalizedAddressRecord {
  chainId: number
  address: string
  frame?: string
}

export interface AddressCollision {
  chainId: number
  address: string
  kept: { id: string; frame?: string }
  dropped: { id: string; frame?: string }
}

export interface TokenlistEntry {
  chainId: number
  address: string
  symbol: string
  name?: string
  tags?: string[]
  logoURI?: string
  extensions?: {
    underlying?: string
    underlyingAToken?: string
    pool?: string
    umbrella?: string
  }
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
  /** Derived/framed tokens whose underlying address could not be resolved. */
  unmatchedDerived: Array<{
    chainId: number
    address: string
    symbol: string
    tags: string[]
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

export function extractAddressAndFrame(entry: TokenAddressEntry): {
  address: string
  frame?: string
} {
  if (typeof entry === 'string') return { address: entry }
  return { address: entry.address, frame: entry.frame }
}

/**
 * Validates the `addresses` field of a token metadata JSON file.
 * Returns human-readable error strings (empty when valid).
 */
export function validateTokenAddresses(
  raw: unknown,
  knownFrames: ReadonlySet<string>,
): string[] {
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
      const entry = list[i]
      const loc = `addresses["${chainKey}"][${i}]`

      let address: unknown
      let frame: unknown

      if (typeof entry === 'string') {
        address = entry
      } else if (
        typeof entry === 'object' &&
        entry !== null &&
        !Array.isArray(entry)
      ) {
        const obj = entry as Record<string, unknown>
        for (const k of Object.keys(obj)) {
          if (k !== 'address' && k !== 'frame') {
            errors.push(`${loc}: unknown field "${k}" (known: address, frame)`)
          }
        }
        address = obj.address
        frame = obj.frame
        if (typeof frame !== 'string' || !knownFrames.has(frame)) {
          errors.push(
            `${loc}: invalid frame "${String(frame)}" (known: ${[...knownFrames].sort().join(', ')})`,
          )
        }
      } else {
        errors.push(
          `${loc}: must be a lowercase 0x address string or { address, frame }`,
        )
        continue
      }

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
      const { address, frame } = extractAddressAndFrame(entry)
      out.push(frame ? { chainId, address, frame } : { chainId, address })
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
  const owners = new Map<string, { id: string; frame?: string }>()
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
          dropped: { id: token.id, frame: rec.frame },
        })
      } else {
        owners.set(key, { id: token.id, frame: rec.frame })
      }
    }
  }

  return collisions
}

function compareEntries(a: TokenAddressEntry, b: TokenAddressEntry): number {
  const ea = extractAddressAndFrame(a)
  const eb = extractAddressAndFrame(b)
  const fa = ea.frame ?? ''
  const fb = eb.frame ?? ''
  if (fa !== fb) return fa < fb ? -1 : 1
  return ea.address < eb.address ? -1 : ea.address > eb.address ? 1 : 0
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
  const byChain = new Map<number, Map<string, TokenAddressEntry>>()

  const put = (
    chainId: number,
    address: string,
    frame: string | undefined,
    preserveExisting: boolean,
  ) => {
    const lower = address.toLowerCase()
    if (!VALID_LOWERCASE_ADDRESS.test(lower)) return
    let chainMap = byChain.get(chainId)
    if (!chainMap) {
      chainMap = new Map()
      byChain.set(chainId, chainMap)
    }
    if (preserveExisting && chainMap.has(lower)) return
    chainMap.set(lower, frame ? { address: lower, frame } : lower)
  }

  for (const rec of flattenTokenAddresses(existing)) {
    put(rec.chainId, rec.address, rec.frame, false)
  }
  for (const rec of incoming) {
    put(rec.chainId, rec.address, rec.frame, true)
  }

  const result: TokenAddresses = {}
  const sortedChains = [...byChain.keys()].sort((a, b) => a - b)
  for (const chainId of sortedChains) {
    const entries = [...byChain.get(chainId)!.values()].sort(compareEntries)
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

function frameForDerivedToken(
  entry: TokenlistEntry,
  underlyingIsWrappedAave: boolean,
): string | null {
  const tags = new Set(entry.tags ?? [])
  if (tags.has('aTokenV2') || tags.has('aTokenV3')) return 'a'
  if (tags.has('staticAT') || tags.has('stataToken')) return 'wa'
  if (tags.has('uStkToken')) return underlyingIsWrappedAave ? 'stkwa' : 'stk'
  return null
}

/**
 * Maps entries from `@bgd-labs/aave-address-book/tokenlist` onto canonical
 * token ids (with optional frame overlays for aTokens, wa/stataTokens, and
 * Umbrella staked tokens).
 */
export function parseTokenlistAddresses(
  entries: readonly TokenlistEntry[],
  resolveTokenId: (input: string) => string | null,
): TokenlistSyncResult {
  const byTokenId = new Map<string, NormalizedAddressRecord[]>()
  const unmatchedUnderlyings: TokenlistSyncResult['unmatchedUnderlyings'] = []
  const unmatchedDerived: TokenlistSyncResult['unmatchedDerived'] = []

  const pushRecord = (tokenId: string, rec: NormalizedAddressRecord) => {
    let list = byTokenId.get(tokenId)
    if (!list) {
      list = []
      byTokenId.set(tokenId, list)
    }
    list.push(rec)
  }

  // Index every entry by (chainId, lowercase address) so derived tokens can
  // follow extensions.underlying (1 or 2 hops for stkwa tokens).
  const entryByKey = new Map<string, TokenlistEntry>()
  for (const e of entries) {
    entryByKey.set(`${e.chainId}:${e.address.toLowerCase()}`, e)
  }

  // Pass 1: resolve all underlying tokens.
  const underlyingTokenId = new Map<string, string>()
  let matchedCount = 0

  for (const entry of entries) {
    const tags = new Set(entry.tags ?? [])
    if (!tags.has('underlying')) continue

    const addr = entry.address.toLowerCase()
    const key = `${entry.chainId}:${addr}`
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
    underlyingTokenId.set(key, tokenId)
    pushRecord(tokenId, { chainId: entry.chainId, address: addr })
    matchedCount++
  }

  // Helper: trace extensions.underlying up to 3 hops to find the base tokenId
  // and whether the immediate parent is a wrapped/static aToken (wa/stata).
  const resolveParent = (
    entry: TokenlistEntry,
  ): { tokenId: string; parentIsWa: boolean } | null => {
    const directUnderlying = entry.extensions?.underlying?.toLowerCase()
    if (!directUnderlying) return null

    const parentKey = `${entry.chainId}:${directUnderlying}`
    const parentEntry = entryByKey.get(parentKey)
    const parentTags = new Set(parentEntry?.tags ?? [])
    const parentIsWa =
      parentTags.has('staticAT') || parentTags.has('stataToken')

    // Walk up to 3 hops to reach a resolved underlying token.
    let cursorKey: string | undefined = parentKey
    for (let depth = 0; depth < 3 && cursorKey; depth++) {
      const hit = underlyingTokenId.get(cursorKey)
      if (hit) return { tokenId: hit, parentIsWa }
      const node = entryByKey.get(cursorKey)
      const next = node?.extensions?.underlying?.toLowerCase()
      cursorKey = next ? `${entry.chainId}:${next}` : undefined
    }
    return null
  }

  // Pass 2: resolve derived tokens (aTokens, wa/stataTokens, uStkTokens).
  for (const entry of entries) {
    const tags = new Set(entry.tags ?? [])
    if (tags.has('underlying')) continue

    const addr = entry.address.toLowerCase()
    const parent = resolveParent(entry)
    if (!parent) {
      unmatchedDerived.push({
        chainId: entry.chainId,
        address: addr,
        symbol: entry.symbol,
        tags: entry.tags ?? [],
      })
      continue
    }

    const frame = frameForDerivedToken(entry, parent.parentIsWa)
    if (!frame) {
      unmatchedDerived.push({
        chainId: entry.chainId,
        address: addr,
        symbol: entry.symbol,
        tags: entry.tags ?? [],
      })
      continue
    }

    pushRecord(parent.tokenId, {
      chainId: entry.chainId,
      address: addr,
      frame,
    })
    matchedCount++
  }

  return {
    byTokenId,
    unmatchedUnderlyings,
    unmatchedDerived,
    matchedCount,
  }
}
