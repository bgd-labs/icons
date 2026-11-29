// The mirror's brain, free of any Figma API: what each page should contain
// and where, and how that differs from what the file already holds. The
// plugin shell (code.ts) only executes the result.

import type { MirrorBundle, MirrorFrame, MirrorIcon } from './bundle.ts'

export type PageName = 'Tokens' | 'Chains' | 'Brands' | 'Frames'

export interface PlannedVariant {
  /** Figma variant name; `Variant=Full` yields a "Variant" property. */
  name: 'Variant=Full' | 'Variant=Mono'
  svg: string
  /** Offset inside the set, applied before combineAsVariants. */
  dx: number
  dy: number
}

export interface PlannedSet {
  /** Stable identity across runs: `<type>:<id>`. */
  key: string
  name: string
  description: string
  x: number
  y: number
  variants: [PlannedVariant, PlannedVariant]
  /** Changes whenever anything the set displays changes. */
  hash: string
}

export interface PlannedPage {
  name: PageName
  sets: PlannedSet[]
}

export interface MirrorPlan {
  pages: PlannedPage[]
}

export const LAYOUT = {
  columns: 12,
  icon: 32,
  variantGap: 16,
  cellW: 120,
  cellH: 72,
  margin: 64,
} as const

// Codepoint order, not locale order: the layout must not depend on the
// machine that runs the plugin.
const byId = <T extends { id: string }>(a: T, b: T) =>
  a.id < b.id ? -1 : a.id > b.id ? 1 : 0

export function hashOf(...parts: string[]): string {
  let h = 0x811c9dc5
  for (const part of parts) {
    for (let i = 0; i < part.length; i++) {
      h ^= part.charCodeAt(i)
      h = Math.imul(h, 0x01000193)
    }
    h ^= 0xff
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(16).padStart(8, '0')
}

function describeIcon(i: MirrorIcon): string {
  const lines = [`name: ${i.name}`]
  if (i.symbol) lines.push(`symbol: ${i.symbol}`)
  if (i.chainId !== undefined) lines.push(`chainId: ${i.chainId}`)
  if (i.aliases.length > 0) lines.push(`aliases: ${i.aliases.join(', ')}`)
  if (i.brandColor) lines.push(`brandColor: ${i.brandColor}`)
  return lines.join('\n')
}

function describeFrame(f: MirrorFrame): string {
  return [`name: ${f.id} frame`, `prefixes: ${f.prefixes.join(', ')}`].join(
    '\n',
  )
}

function place(index: number): Pick<PlannedSet, 'x' | 'y'> {
  const { columns, cellW, cellH, margin } = LAYOUT
  return {
    x: margin + (index % columns) * cellW,
    y: margin + Math.floor(index / columns) * cellH,
  }
}

function planSet(
  index: number,
  key: string,
  name: string,
  description: string,
  fullSvg: string,
  monoSvg: string,
): PlannedSet {
  return {
    key,
    name,
    description,
    ...place(index),
    variants: [
      { name: 'Variant=Full', svg: fullSvg, dx: 0, dy: 0 },
      {
        name: 'Variant=Mono',
        svg: monoSvg,
        dx: LAYOUT.icon + LAYOUT.variantGap,
        dy: 0,
      },
    ],
    hash: hashOf(name, description, fullSvg, monoSvg),
  }
}

export function planMirror(bundle: MirrorBundle): MirrorPlan {
  const iconPage = (type: MirrorIcon['type'], name: PageName): PlannedPage => ({
    name,
    sets: bundle.icons
      .filter((i) => i.type === type)
      .sort(byId)
      .map((i, n) =>
        planSet(
          n,
          `${type}:${i.id}`,
          i.id,
          describeIcon(i),
          i.fullSvg,
          i.monoSvg,
        ),
      ),
  })
  return {
    pages: [
      iconPage('token', 'Tokens'),
      iconPage('chain', 'Chains'),
      iconPage('brand', 'Brands'),
      {
        name: 'Frames',
        sets: [...bundle.frames]
          .sort(byId)
          .map((f, n) =>
            planSet(
              n,
              `frame:${f.id}`,
              f.id,
              describeFrame(f),
              f.fullSvg,
              f.monoSvg,
            ),
          ),
      },
    ],
  }
}

export interface ExistingSet {
  nodeId: string
  key: string
  hash: string
}

export interface PageActions {
  /** Not in the file yet: build from scratch. */
  create: PlannedSet[]
  /** In the file with different content: replace the variants' artwork in place. */
  update: { nodeId: string; set: PlannedSet }[]
  /** Unchanged content: only reposition and refresh the description. */
  keep: { nodeId: string; set: PlannedSet }[]
  /** Node ids owned by the plugin but no longer wanted, or duplicated. */
  remove: string[]
}

/**
 * Diff a page's plan against the plugin-owned sets already on it. Updating
 * in place, instead of delete and recreate, keeps component identity, so
 * instances placed in designs survive a rebuild. A key present more than
 * once (a hand copy of an owned node) keeps its first node and removes the
 * rest.
 */
export function reconcile(
  planned: readonly PlannedSet[],
  existing: readonly ExistingSet[],
): PageActions {
  const wanted = new Set(planned.map((s) => s.key))
  const have = new Map<string, ExistingSet>()
  const remove: string[] = []
  for (const e of existing) {
    if (!wanted.has(e.key) || have.has(e.key)) remove.push(e.nodeId)
    else have.set(e.key, e)
  }

  const actions: PageActions = { create: [], update: [], keep: [], remove }
  for (const set of planned) {
    const current = have.get(set.key)
    if (!current) actions.create.push(set)
    else if (current.hash !== set.hash) {
      actions.update.push({ nodeId: current.nodeId, set })
    } else actions.keep.push({ nodeId: current.nodeId, set })
  }
  return actions
}
