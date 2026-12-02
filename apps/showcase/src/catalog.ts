import type { IconMeta, IconType } from '@bgd-labs/icons'
import { getAliases, listIcons } from '@bgd-labs/icons'

export const ALL: IconMeta[] = listIcons().sort((a, b) =>
  (a.symbol ?? a.name).localeCompare(b.symbol ?? b.name, 'en', {
    sensitivity: 'base',
  }),
)

export const TYPES: { key: IconType | 'all'; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'token', label: 'Tokens' },
  { key: 'chain', label: 'Chains' },
  { key: 'brand', label: 'Brands' },
]

export const COUNTS: Record<IconType | 'all', number> = {
  all: ALL.length,
  token: 0,
  chain: 0,
  brand: 0,
}
for (const m of ALL) COUNTS[m.type]++

/** Chain icon metadata by numeric chain id, for labelling address rows. */
export const CHAINS_BY_ID = new Map<number, IconMeta>()
for (const m of ALL) if (m.chainId != null) CHAINS_BY_ID.set(m.chainId, m)

export const key = (m: Pick<IconMeta, 'type' | 'id'>) => `${m.type}:${m.id}`

interface Indexed {
  meta: IconMeta
  /** Exact-match keys: id, symbol, chain id, aliases (lowercased). */
  exact: string[]
  /** Free text: everything above plus the display name. */
  hay: string
}

const INDEX: Indexed[] = ALL.map((meta) => {
  const exact = [
    meta.id,
    meta.symbol?.toLowerCase(),
    meta.chainId != null ? String(meta.chainId) : undefined,
    ...getAliases(meta.type, meta.id),
  ].filter((s): s is string => !!s)
  return { meta, exact, hay: [...exact, meta.name.toLowerCase()].join(' ') }
})

/**
 * Ranked search: exact key hits, then prefix hits, then substring hits. Keeps
 * the catalogue's alphabetical order inside each rank so results don't jump
 * around as the query grows.
 */
export function search(query: string, type: IconType | 'all'): IconMeta[] {
  const q = query.trim().toLowerCase()
  const pool =
    type === 'all' ? INDEX : INDEX.filter((e) => e.meta.type === type)
  if (!q) return pool.map((e) => e.meta)

  const ranks: IconMeta[][] = [[], [], []]
  for (const e of pool) {
    if (e.exact.includes(q)) ranks[0].push(e.meta)
    else if (
      e.exact.some((k) => k.startsWith(q)) ||
      e.meta.name.toLowerCase().startsWith(q)
    )
      ranks[1].push(e.meta)
    else if (e.hay.includes(q)) ranks[2].push(e.meta)
  }
  return ranks.flat()
}

export const isAddressQuery = (q: string) =>
  /^0x[0-9a-f]{2,40}$/i.test(q.trim())

export const FRAMES: { id: string; name: string; note: string }[] = [
  { id: 'a', name: 'aToken', note: 'Aave deposit receipt' },
  { id: 'wa', name: 'waToken', note: 'Wrapped / static aToken' },
  { id: 'stk', name: 'stkToken', note: 'Safety Module stake' },
  { id: 'stkwa', name: 'stkwaToken', note: 'Staked waToken' },
]
