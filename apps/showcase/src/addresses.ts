/**
 * On-chain address book, read from the repo's token metadata at build time.
 * The published packages don't ship addresses (only the CDN tree does), so the
 * showcase pulls them straight from `assets/tokens/*.json`. This module is only
 * ever loaded through a dynamic import, so the ~80 KB of addresses stays out of
 * the first paint and arrives as one chunk.
 */
type RawEntry = string | { address: string; frame?: string }
type RawAddresses = Record<string, RawEntry[]>

const files = import.meta.glob<{ addresses?: RawAddresses }>(
  '../../../assets/tokens/*.json',
  { eager: true, import: 'default' },
)

export interface AddressRecord {
  /** Canonical token id. */
  id: string
  chainId: number
  /** Lowercase 0x address. */
  address: string
  frame?: string
}

const byToken = new Map<string, AddressRecord[]>()
const all: AddressRecord[] = []

for (const [path, { addresses }] of Object.entries(files)) {
  if (!addresses) continue
  const id = path.slice(path.lastIndexOf('/') + 1, -'.json'.length)
  const list: AddressRecord[] = []
  for (const [chain, entries] of Object.entries(addresses)) {
    for (const entry of entries) {
      const rec: AddressRecord =
        typeof entry === 'string'
          ? { id, chainId: Number(chain), address: entry.toLowerCase() }
          : {
              id,
              chainId: Number(chain),
              address: entry.address.toLowerCase(),
              frame: entry.frame,
            }
      list.push(rec)
      all.push(rec)
    }
  }
  list.sort(
    (a, b) =>
      a.chainId - b.chainId ||
      Number(!!a.frame) - Number(!!b.frame) ||
      (a.frame ?? '').localeCompare(b.frame ?? ''),
  )
  byToken.set(id, list)
}

export function addressesFor(id: string): AddressRecord[] {
  return byToken.get(id) ?? []
}

/** Prefix match on a lowercase `0x…` query; exact hits sort first. */
export function findByAddress(query: string, limit = 12): AddressRecord[] {
  const q = query.toLowerCase()
  const exact: AddressRecord[] = []
  const prefix: AddressRecord[] = []
  for (const rec of all) {
    if (rec.address === q) exact.push(rec)
    else if (rec.address.startsWith(q)) prefix.push(rec)
  }
  return [...exact, ...prefix].slice(0, limit)
}

export const ADDRESS_COUNT = all.length
