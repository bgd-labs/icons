// The add-icon input boundary. A draft is untrusted JSON written by an agent
// or a person; parseDraft turns it into a ParsedDraft the rest of the
// pipeline trusts, or returns every problem at once.

import type { IconType } from '../../packages/core/src/types'
import { normalizeAlias } from '../../packages/core/src/internal/identity'
import {
  VALID_CHAIN_ID_KEY,
  extractAddressAndFrame,
  mergeTokenAddresses,
  validateTokenAddresses,
  type NormalizedAddressRecord,
  type TokenAddressEntry,
  type TokenAddresses,
} from './addresses.ts'

export interface IconSource {
  url: string
  note?: string
}

export interface IconDraft {
  type: IconType
  /** Required for chains and brands; tokens derive it from the symbol. */
  id?: string
  name: string
  symbol?: string
  chainId?: number
  /** Numeric aliases (testnet chain ids) are valid on chains only. */
  aliases?: (string | number)[]
  /** Optional chainId -> address list (tokens only). */
  addresses?: TokenAddresses
  brandColor?: string
  /** Path to the source SVG, relative to the draft file. Optional on --update. */
  full?: string
  /** Path to a hand-made mono SVG; derived from `full` when absent. */
  mono?: string
  /** --update only: rebuild the mono from the full art instead of keeping it. */
  deriveMono?: boolean
  sources: IconSource[]
}

export type ParsedDraft = Omit<IconDraft, 'id'> & { id: string }

export type Parsed<T> = { ok: true; value: T } | { ok: false; errors: string[] }

export const ID_RE = /^[a-z0-9]+$/
const HEX_RE = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i
const KNOWN_KEYS = new Set([
  'type',
  'id',
  'name',
  'symbol',
  'chainId',
  'aliases',
  'addresses',
  'brandColor',
  'full',
  'mono',
  'deriveMono',
  'sources',
])

export function deriveTokenId(symbol: string): string {
  return symbol.toLowerCase().replace(/[^a-z0-9]/g, '')
}

function str(v: unknown): string | undefined {
  return typeof v === 'string' && v.trim() ? v.trim() : undefined
}

function parseAliases(
  raw: unknown,
  type: IconType,
  errors: string[],
): (string | number)[] | undefined {
  if (raw === undefined) return undefined
  if (!Array.isArray(raw) || raw.length > 20) {
    errors.push('aliases must be an array of at most 20 entries')
    return undefined
  }
  const out: (string | number)[] = []
  raw.forEach((a, i) => {
    if (typeof a === 'number' && type === 'chain') {
      if (Number.isSafeInteger(a) && a > 0) out.push(a)
      else errors.push(`aliases[${i}] must be a positive integer`)
    } else if (typeof a === 'string' && a.trim() && a.length <= 50) {
      if (normalizeAlias(a) === '') {
        errors.push(`aliases[${i}] "${a}" normalises to an empty string`)
      } else out.push(a.trim())
    } else {
      errors.push(
        `aliases[${i}] must be a non-empty string (max 50 chars)${type === 'chain' ? ' or a positive integer' : ''}`,
      )
    }
  })
  return [...new Set(out)]
}

const KNOWN_FRAMES = new Set(['a', 'stk', 'stkwa', 'wa'])

function parseAddresses(
  raw: unknown,
  type: IconType,
  errors: string[],
): TokenAddresses | undefined {
  if (raw === undefined) return undefined
  if (type !== 'token') {
    errors.push('addresses is only valid for tokens')
    return undefined
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    errors.push('"addresses" must be an object keyed by numeric chainId')
    return undefined
  }
  // Normalize checksummed/uppercase hex to lowercase before validating so
  // authors/agents can paste EIP-55 addresses directly into drafts.
  const lowered: Record<string, unknown> = {}
  const incoming: NormalizedAddressRecord[] = []
  for (const [chainKey, list] of Object.entries(
    raw as Record<string, unknown>,
  )) {
    if (!Array.isArray(list)) {
      lowered[chainKey] = list
      continue
    }
    lowered[chainKey] = list.map((item) => {
      if (typeof item === 'string') return item.trim().toLowerCase()
      if (typeof item === 'object' && item !== null && !Array.isArray(item)) {
        const obj = item as Record<string, unknown>
        return {
          ...obj,
          ...(typeof obj.address === 'string'
            ? { address: obj.address.trim().toLowerCase() }
            : {}),
        }
      }
      return item
    })
  }
  const addrErrors = validateTokenAddresses(lowered, KNOWN_FRAMES)
  if (addrErrors.length > 0) {
    errors.push(...addrErrors)
    return undefined
  }
  for (const [chainKey, list] of Object.entries(lowered as TokenAddresses)) {
    if (!VALID_CHAIN_ID_KEY.test(chainKey)) continue
    const chainId = Number(chainKey)
    for (const entry of list as TokenAddressEntry[]) {
      const { address, frame } = extractAddressAndFrame(entry)
      incoming.push(frame ? { chainId, address, frame } : { chainId, address })
    }
  }
  return mergeTokenAddresses(undefined, incoming)
}

function parseSources(raw: unknown, errors: string[]): IconSource[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    errors.push('sources must list at least one URL the artwork came from')
    return []
  }
  const out: IconSource[] = []
  raw.forEach((s: unknown, i: number) => {
    const o = (typeof s === 'object' && s !== null ? s : {}) as Record<
      string,
      unknown
    >
    const url = str(o.url)
    let ok = false
    try {
      ok = !!url && /^https?:$/.test(new URL(url).protocol)
    } catch {
      ok = false
    }
    if (!ok || !url) {
      errors.push(`sources[${i}].url must be an http(s) URL`)
      return
    }
    const note = str(o.note)
    out.push(note ? { url, note } : { url })
  })
  return out
}

/**
 * On `--update` every field except `type`, `id` and `sources` may be omitted
 * and keeps the existing icon's value, so `full` and a token's `symbol`
 * (when `id` is explicit) are optional there.
 */
export function parseDraft(
  raw: unknown,
  opts: { update?: boolean } = {},
): Parsed<ParsedDraft> {
  const update = opts.update === true
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ok: false, errors: ['draft must be a JSON object'] }
  }
  const input = raw as Record<string, unknown>
  const errors: string[] = []

  for (const key of Object.keys(input)) {
    if (!KNOWN_KEYS.has(key)) errors.push(`unknown field "${key}"`)
  }

  const type = input.type
  if (type !== 'token' && type !== 'chain' && type !== 'brand') {
    return {
      ok: false,
      errors: [...errors, 'type must be "token", "chain", or "brand"'],
    }
  }

  const name = str(input.name)
  if (!name || name.length > 100)
    errors.push('name is required (max 100 chars)')

  const symbol = str(input.symbol)
  if (type === 'token') {
    if (symbol ? symbol.length > 20 : !(update && input.id !== undefined)) {
      errors.push('symbol is required for tokens (max 20 chars)')
    }
  } else if (input.symbol !== undefined) {
    errors.push('symbol is only valid for tokens')
  }

  let chainId: number | undefined
  if (type === 'chain') {
    if (input.chainId !== undefined) {
      const n = input.chainId
      if (typeof n !== 'number' || !Number.isSafeInteger(n) || n <= 0) {
        errors.push('chainId must be a positive integer')
      } else chainId = n
    }
  } else if (input.chainId !== undefined) {
    errors.push('chainId is only valid for chains')
  }

  const explicitId = str(input.id)
  let id = explicitId
  if (type === 'token') {
    id ??= symbol ? deriveTokenId(symbol) : undefined
    if (!id)
      errors.push('symbol has no alphanumeric characters to derive an id')
  } else if (!id) {
    errors.push(`id is required for ${type}s (^[a-z0-9]+$)`)
  }
  if (id && (id.length > 40 || !ID_RE.test(id))) {
    errors.push(`id "${id}" must match ^[a-z0-9]+$ (max 40 chars)`)
    id = undefined
  }

  const aliases = parseAliases(input.aliases, type, errors)
  const addresses = parseAddresses(input.addresses, type, errors)

  let brandColor: string | undefined
  if (input.brandColor !== undefined) {
    const c = str(input.brandColor)
    if (!c || !HEX_RE.test(c)) errors.push('brandColor must be #rgb or #rrggbb')
    else brandColor = c.toLowerCase()
  }

  const full = str(input.full)
  if (!full && !update) {
    errors.push('full (path to the source SVG) is required')
  }
  if (input.full !== undefined && !full) {
    errors.push('full must be a non-empty path when present')
  }
  const mono = str(input.mono)
  if (input.mono !== undefined && !mono) {
    errors.push('mono must be a non-empty path when present')
  }
  let deriveMono: boolean | undefined
  if (input.deriveMono !== undefined) {
    if (input.deriveMono !== true) errors.push('deriveMono must be true')
    else if (!update) errors.push('deriveMono is only valid with --update')
    else if (mono) errors.push('deriveMono and mono are mutually exclusive')
    else deriveMono = true
  }

  const sources = parseSources(input.sources, errors)

  if (errors.length > 0 || !id || !name) return { ok: false, errors }

  return {
    ok: true,
    value: {
      type,
      id,
      name,
      ...(symbol && { symbol }),
      ...(chainId !== undefined && { chainId }),
      ...(aliases && { aliases }),
      ...(addresses && { addresses }),
      ...(brandColor && { brandColor }),
      ...(full && { full }),
      ...(mono && { mono }),
      ...(deriveMono && { deriveMono }),
      sources,
    },
  }
}
