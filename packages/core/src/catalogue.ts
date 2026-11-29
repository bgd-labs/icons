import { decodeAliases, decodeMeta } from './internal/codec'
import {
  buildGlobalAliases,
  lookupIdentity,
  lookupMeta,
} from './internal/identity'
import type { Identity } from './internal/identity'
import type { IconMeta, IconType, IconVariant, ResolveResult } from './types'

export type { IconMeta, IconType, IconVariant, ResolveResult } from './types'

export interface CatalogueResolveOptions {
  type?: IconType
}

/**
 * A decoded catalogue manifest (see scripts/generate.ts `emitCatalogue`).
 * It answers the same questions as the bundled resolver, but from data
 * fetched at runtime, so it can know icons the installed package does not.
 */
export interface Catalogue {
  /** The @bgd-labs/icons version that published this manifest. */
  version: string
  resolve(
    input: string | number,
    options?: CatalogueResolveOptions,
  ): ResolveResult | null
  getMeta(hit: ResolveResult): IconMeta | null
  /** Path of the variant's SVG relative to the catalogue root. */
  svgPath(hit: ResolveResult, variant: IconVariant): string
}

const TYPE_DIRS: Record<IconType, string> = {
  token: 'tokens',
  chain: 'chains',
  brand: 'brands',
}

// Ids become URL path segments under the catalogue root. A manifest comes
// from the network, so an id that could climb out of its directory or smuggle
// a query/fragment is a miss, not a request. Every real asset id matches.
const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._-]*$/

function isTables(value: unknown): value is Record<IconType, string> {
  if (typeof value !== 'object' || value === null) return false
  const tables = value as Record<string, unknown>
  return (
    typeof tables.token === 'string' &&
    typeof tables.chain === 'string' &&
    typeof tables.brand === 'string'
  )
}

/**
 * Validates untrusted manifest JSON at the boundary. Returns null for any
 * shape or format this version of the codec does not understand, so a
 * future format bump degrades to "no fallback" instead of mis-decoding.
 */
export function parseCatalogue(raw: unknown): Catalogue | null {
  if (typeof raw !== 'object' || raw === null) return null
  const m = raw as Record<string, unknown>
  if (m.format !== 1) return null
  if (typeof m.version !== 'string') return null
  if (!isTables(m.meta) || !isTables(m.aliases)) return null

  const meta = decodeMeta(m.meta)
  const typeAliases = decodeAliases(m.aliases)
  // Built on first untyped lookup, like resolve.ts: typed-only callers
  // never pay for the cross-type map.
  let globalAliases: Record<string, Identity> | null = null
  const indexes = {
    get aliases() {
      return (globalAliases ??= buildGlobalAliases(typeAliases))
    },
    typeAliases,
  }

  return {
    version: m.version,
    resolve(input, options = {}) {
      const hit = lookupIdentity(
        input,
        indexes,
        options.type ? { type: options.type } : {},
      )
      return hit && SAFE_ID.test(hit.id) ? hit : null
    },
    getMeta: (hit) => lookupMeta(hit, meta),
    svgPath: (hit, variant) =>
      `${TYPE_DIRS[hit.type]}/${hit.id}_${variant}.svg`,
  }
}
