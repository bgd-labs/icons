#!/usr/bin/env tsx

// pnpm icons:sync-addresses [--check]
//
// Seeds/updates the optional `addresses` map in `assets/tokens/*.json` from
// `@bgd-labs/aave-address-book/tokenlist` plus the standard ERC-7528 native
// gas-token sentinel (`0xeeee...eeee`) for chains present in `assets/chains/`.
//
// Existing manually authored addresses are preserved; output is canonically
// sorted and formatted with Prettier so diffs stay minimal and reviewable.

import { readFileSync, writeFileSync } from 'fs'
import { resolve } from 'path'
import { format, resolveConfig } from 'prettier'
import {
  buildIdentityIndexes,
  lookupIdentity,
} from '../packages/core/src/internal/identity'
import {
  NATIVE_TOKEN_ADDRESS,
  NATIVE_TOKEN_BY_CHAIN,
  flattenTokenAddresses,
  mergeTokenAddresses,
  parseTokenlistAddresses,
  type NormalizedAddressRecord,
  type TokenlistEntry,
} from './lib/addresses'
import { assetDir, loadMetaCatalogue, toIdentityAssets } from './lib/catalogue'
import { bold, cyan, dim, green, padLabel, yellow } from './lib/ansi'

const CHECK_ONLY = process.argv.includes('--check')

async function loadTokenlist(): Promise<TokenlistEntry[]> {
  const mod = (await import('@bgd-labs/aave-address-book/tokenlist')) as {
    tokens?: TokenlistEntry[]
    default?: {
      tokens?: TokenlistEntry[]
      default?: { tokens?: TokenlistEntry[] }
    }
  }
  const tokens =
    mod.tokens ?? mod.default?.tokens ?? mod.default?.default?.tokens
  if (!Array.isArray(tokens)) {
    throw new Error(
      'Could not read tokens array from @bgd-labs/aave-address-book/tokenlist',
    )
  }
  return tokens
}

async function main() {
  const t0 = performance.now()
  console.log()
  console.log(
    bold(`  @bgd-labs/icons — sync-addresses${CHECK_ONLY ? ' (check)' : ''}`),
  )
  console.log()

  const cat = loadMetaCatalogue()
  const indexes = buildIdentityIndexes(toIdentityAssets(cat))
  const tokenIds = new Set(cat.tokens.map((t) => t.id))

  const resolveTokenId = (input: string): string | null => {
    const hit = lookupIdentity(input, indexes, { type: 'token' })
    return hit ? hit.id : null
  }

  const entries = await loadTokenlist()
  const synced = parseTokenlistAddresses(entries, resolveTokenId)

  // Seed standard ERC-7528 native currency sentinel on chains present in repo.
  const repoChainIds = new Set<number>()
  for (const chain of cat.chains) {
    if (chain.chainId) repoChainIds.add(chain.chainId)
    for (const alias of chain.aliases) {
      if (/^[1-9]\d*$/.test(alias)) repoChainIds.add(Number(alias))
    }
  }

  const pushIncoming = (tokenId: string, rec: NormalizedAddressRecord) => {
    let list = synced.byTokenId.get(tokenId)
    if (!list) {
      list = []
      synced.byTokenId.set(tokenId, list)
    }
    list.push(rec)
  }

  let nativeAdded = 0
  for (const [chainStr, tokenId] of Object.entries(NATIVE_TOKEN_BY_CHAIN)) {
    const chainId = Number(chainStr)
    if (!repoChainIds.has(chainId)) continue
    if (!tokenIds.has(tokenId)) continue
    pushIncoming(tokenId, { chainId, address: NATIVE_TOKEN_ADDRESS })
    nativeAdded++
  }

  // Track existing (chainId, address) owners across all tokens so incoming
  // records never steal an address already owned by a different token.
  const existingOwner = new Map<string, string>()
  for (const token of cat.tokens) {
    for (const rec of flattenTokenAddresses(token.addresses)) {
      existingOwner.set(`${rec.chainId}:${rec.address}`, token.id)
    }
  }

  const prettierConfig = await resolveConfig(
    resolve(process.cwd(), 'assets/tokens/usdc.json'),
  )
  const tokensDir = assetDir('tokens')

  let filesUpdated = 0
  let totalAddresses = 0

  for (const token of cat.tokens) {
    const rawIncoming = synced.byTokenId.get(token.id) ?? []
    const safeIncoming = rawIncoming.filter((rec) => {
      const owner = existingOwner.get(`${rec.chainId}:${rec.address}`)
      return owner === undefined || owner === token.id
    })

    const merged = mergeTokenAddresses(token.addresses, safeIncoming)
    const count = flattenTokenAddresses(merged).length
    totalAddresses += count
    if (count === 0) continue

    const jsonPath = resolve(tokensDir, `${token.id}.json`)
    const before = readFileSync(jsonPath, 'utf-8')
    const rawJson = JSON.parse(before) as Record<string, unknown>
    rawJson.addresses = merged

    const after = await format(JSON.stringify(rawJson), {
      ...prettierConfig,
      parser: 'json',
    })

    if (after !== before) {
      filesUpdated++
      if (!CHECK_ONLY) {
        writeFileSync(jsonPath, after)
      }
    }
  }

  console.log(
    `  ${dim(padLabel('Tokenlist', 18))} ${entries.length} entries (${synced.matchedCount} matched, ${synced.unmatchedUnderlyings.length} unmatched underlying, ${synced.unmatchedDerived.length} unmatched derived)`,
  )
  console.log(
    `  ${dim(padLabel('Native sentinels', 18))} ${nativeAdded} chains`,
  )
  console.log(
    `  ${cyan(padLabel('Total addresses', 18))} ${totalAddresses} across ${synced.byTokenId.size} tokens`,
  )
  console.log(
    `  ${dim(padLabel('JSON files', 18))} ${filesUpdated} ${CHECK_ONLY ? 'would change' : 'updated'}`,
  )

  if (synced.unmatchedUnderlyings.length > 0) {
    const uniqueSymbols = [
      ...new Set(synced.unmatchedUnderlyings.map((u) => u.symbol)),
    ].sort()
    console.log()
    console.log(
      `  ${yellow(`Unmatched underlying symbols (${uniqueSymbols.length}):`)} ${uniqueSymbols.join(', ')}`,
    )
  }

  const elapsed = Math.round(performance.now() - t0)
  console.log()
  console.log(`  ${green('done')} in ${elapsed}ms`)
  console.log()

  if (CHECK_ONLY && filesUpdated > 0) {
    process.exit(1)
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
