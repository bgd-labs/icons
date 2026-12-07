// The pure core of `pnpm icon:add`: a parsed draft plus the source SVG text
// and the current catalogue in, finished file contents out. No filesystem,
// no DOM. The CLI shell (scripts/add-icon.ts) owns every side effect.

import {
  buildIdentityIndexes,
  normalizeAlias,
} from '../../packages/core/src/internal/identity'
import type { IconType } from '../../packages/core/src/types'
import { optimizeSvg } from '../svg-optimizer.ts'
import { toIdentityAssets } from './catalogue.ts'
import type { AssetDirName, MetaCatalogue } from './catalogue.ts'
import { checkAddressCollisions, type TokenAddresses } from './addresses.ts'
import { dominantColor } from './dominant-color.ts'
import { DeriveError, deriveMono } from './mono-derive.ts'
import { checkMonoSeparation } from './mono-gate.ts'
import {
  contentBox,
  dropSourceCanvasRect,
  fitWithReport,
  FitError,
  sourceCanvas,
} from './fit-svg.ts'
import type { Canvas } from './fit-svg.ts'
import type { ParsedDraft } from './icon-draft.ts'
import {
  dropFullCanvasBackgrounds,
  findHardcodedMonoColors,
  replaceColorsWithCurrentColor,
} from './mono-colors.ts'
import {
  checkIdsPrefixed,
  checkNoEmbeddedContent,
  checkViewBox,
} from './svg-checks.ts'
import type { SvgFileResult } from './svg-checks.ts'

export interface BuildInput {
  draft: ParsedDraft
  /** Source SVG text; omitted on --update to keep the committed full. */
  fullSource?: string
  monoSource?: string
  catalogue: MetaCatalogue
  /** The `--update` flag. */
  update: boolean
  /** The icon exists in the committed tree. Decides create vs update. */
  committed: boolean
  /** The committed `{id}.json`, read raw so numeric aliases and flags survive. */
  existingMeta?: Record<string, unknown>
  /** The committed `{id}_full.svg` and `{id}_mono.svg`, kept when not rebuilt. */
  existingFull?: string
  existingMono?: string
}

export interface BuiltIcon {
  type: IconType
  id: string
  mode: 'create' | 'update'
  fullSvg: string
  monoSvg: string
  metadata: Record<string, unknown>
  changeset: string
  fixes: string[]
  warnings: string[]
  monoAutoDerived: boolean
  /** --update left the committed full / mono untouched. */
  fullKept: boolean
  monoKept: boolean
}

export type BuildResult =
  | { ok: true; built: BuiltIcon }
  | { ok: false; errors: string[] }

export function assetDirFor(type: IconType): AssetDirName {
  return `${type}s`
}

const CATALOGUE_KEY = {
  token: 'tokens',
  chain: 'chains',
  brand: 'brands',
} as const

export function formatChangeset(
  d: Pick<ParsedDraft, 'type' | 'name' | 'symbol'>,
  mode: 'create' | 'update',
): string {
  const verb = mode === 'create' ? 'Add' : 'Update'
  const summary =
    d.type === 'token'
      ? `${verb} ${d.name} (${d.symbol}) token icon.`
      : `${verb} ${d.name} ${d.type} icon.`
  // Catalogue changes are not API changes: release as patch.
  return `---\n'@bgd-labs/icons': patch\n'@bgd-labs/icons-react': patch\n---\n\n${summary}\n`
}

interface Collisions {
  errors: string[]
  warnings: string[]
  crossType: boolean
}

// Mirrors validate.ts: same-type id or alias clashes are errors, cross-type
// ones warnings (token-first, ADR-0001). An id shared with another type needs
// crossType: true, which the new metadata sets and the warning reports.
export function checkCollisions(
  draft: ParsedDraft,
  cat: MetaCatalogue,
  update: boolean,
  committed: boolean,
): Collisions {
  const { type, id } = draft
  const key = CATALOGUE_KEY[type]
  const out: Collisions = { errors: [], warnings: [], crossType: false }

  // Create vs update is decided by the committed tree: files an earlier run of
  // this same draft left in the working tree must not turn a new icon into an
  // update, nor make a plain re-run an error.
  if (committed && !update) {
    out.errors.push(
      `${type}:${id} already exists. Pass --update to replace its artwork or metadata.`,
    )
  }
  if (!committed && update) {
    out.errors.push(
      `${type}:${id} is not in the committed tree, so --update has nothing to update. Re-run the draft without --update.`,
    )
  }

  const norm = normalizeAlias(id)
  const sameNorm = cat[key].find(
    (a) => a.id !== id && normalizeAlias(a.id) === norm,
  )
  if (sameNorm) {
    out.errors.push(
      `${type} id "${id}" normalises to the same key as existing "${sameNorm.id}". Choose a distinct id.`,
    )
  }

  const others = (['token', 'chain', 'brand'] as const).filter(
    (t) => t !== type,
  )
  for (const t of others) {
    if (cat[CATALOGUE_KEY[t]].some((a) => a.id === id)) {
      out.crossType = true
      out.warnings.push(
        `id "${id}" also exists as ${t}:${id}; metadata gets crossType: true (typed lookups resolve both)`,
      )
    }
  }

  const base = toIdentityAssets({
    tokens: cat.tokens.filter((a) => !(type === 'token' && a.id === id)),
    chains: cat.chains.filter((a) => !(type === 'chain' && a.id === id)),
    brands: cat.brands.filter((a) => !(type === 'brand' && a.id === id)),
  })
  const { collisions } = buildIdentityIndexes([
    ...base,
    {
      type,
      id,
      symbol: draft.symbol,
      chainId: draft.chainId,
      aliases: draft.aliases,
    },
  ])
  for (const c of collisions) {
    const involvesNew = [c.kept, c.dropped].some(
      (x) => x.type === type && x.id === id,
    )
    if (!involvesNew) continue
    const msg = `Alias "${c.key}": ${c.dropped.type}:${c.dropped.id} collides with ${c.kept.type}:${c.kept.id}`
    if (c.kept.type === c.dropped.type) {
      out.errors.push(`${msg}. One of them would silently never resolve.`)
    } else {
      out.warnings.push(
        `${msg}; untyped lookups resolve token-first, typed lookups still work`,
      )
    }
  }
  if (type === 'token' && draft.addresses) {
    const addrCollisions = checkAddressCollisions([
      ...cat.tokens.filter((t) => t.id !== id),
      { id, addresses: draft.addresses },
    ])
    for (const c of addrCollisions) {
      if (c.dropped.id === id || c.kept.id === id) {
        const other = c.kept.id === id ? c.dropped.id : c.kept.id
        out.errors.push(
          `Address ${c.address} on chain ${c.chainId} collides with token:${other}`,
        )
      }
    }
  }
  return out
}

// Recolouring leaves runs of identical fill="currentColor" that SVGO would
// hoist onto the group on its next pass, and `pnpm validate --check` re-runs
// SVGO and rejects any file it would change. Iterate to the fixpoint so the
// bytes written here are already stable.
function settle(content: string, prefix: string): string {
  for (let i = 0; i < 4; i++) {
    const next = optimizeSvg(content, prefix)
    if (next === content) break
    content = next
  }
  return content
}

// Must run BEFORE SVGO: SVGO drops fill="#000" as the default paint, which
// would leave a mono source with no currentColor at all.
function toCurrentColor(svg: string, label: string, fixes: string[]): string {
  const hardcoded = findHardcodedMonoColors(svg)
  let out = svg
  if (hardcoded.length > 0) {
    fixes.push(
      `replaced ${hardcoded.length} hardcoded color(s) with currentColor in ${label}`,
    )
    out = replaceColorsWithCurrentColor(svg)
  }
  if (!out.includes('currentColor') && !/^<svg\b[^>]*\sfill=/.test(out)) {
    fixes.push(
      `mono had no explicit paint, set fill="currentColor" on ${label}`,
    )
    out = out.replace('<svg ', '<svg fill="currentColor" ')
  }
  return out
}

interface Prepared {
  svg: string
  canvas: Canvas
  box: Canvas
}

const message = (e: unknown) => (e instanceof Error ? e.message : String(e))

// Drops the source-canvas backing rect, then measures the visible content.
// This runs on the source, before any transform: afterwards the backing rect
// is no longer 32x32 and the content box is in fitted units.
function prepareSource(
  source: string,
  label: string,
  fixes: string[],
  errors: string[],
): Prepared | undefined {
  try {
    const svg = dropSourceCanvasRect(source)
    if (svg !== source) {
      fixes.push(`dropped a source-canvas background rect in ${label}`)
    }
    return { svg, canvas: sourceCanvas(svg), box: contentBox(svg) }
  } catch (e) {
    errors.push(`${label}: ${e instanceof FitError ? e.message : message(e)}`)
    return undefined
  }
}

const sameCanvas = (a: Canvas, b: Canvas) =>
  a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h

// `box` places a source onto the canvas. Omit it for art that is already on
// the 32x32 canvas, such as a derived mono.
function processSvg(
  svg: string,
  box: Canvas | undefined,
  prefix: string,
  isMono: boolean,
  fixes: string[],
  errors: string[],
): string | undefined {
  const label = `${prefix}.svg`
  const r: SvgFileResult = { errors: [], warnings: [] }
  let content: string
  try {
    const { svg: fitted, rescaled } = box
      ? fitWithReport(svg, box)
      : { svg, rescaled: false }
    if (rescaled) {
      fixes.push(`fitted the content bounds onto viewBox 0 0 32 32 in ${label}`)
    }
    checkNoEmbeddedContent(fitted, label, r)
    checkViewBox(fitted, label, r)
    content = optimizeSvg(
      isMono ? toCurrentColor(fitted, label, fixes) : fitted,
      prefix,
    )
  } catch (e) {
    errors.push(
      `${label}: ${e instanceof FitError ? e.message : `SVGO optimization failed: ${message(e)}`}`,
    )
    return undefined
  }
  checkIdsPrefixed(content, prefix, label, r)

  const unbacked = dropFullCanvasBackgrounds(content)
  if (unbacked !== content) {
    fixes.push(`dropped a full-canvas background shape in ${label}`)
    content = unbacked
  }
  if (isMono) {
    content = settle(content, prefix)
    if (!content.includes('currentColor')) {
      r.errors.push({
        file: label,
        message: 'Mono SVG does not use currentColor',
      })
    }
  }
  for (const e of r.errors) errors.push(`${e.file}: ${e.message}`)
  return r.errors.length > 0 ? undefined : content
}

const toNumber = (a: string | number, type: IconType) =>
  type === 'chain' && typeof a === 'string' && /^\d+$/.test(a) ? Number(a) : a

// Field order mirrors existing assets (see assets/tokens/usdc.json).
function buildMetadata(
  d: ParsedDraft,
  brandColor: string | undefined,
  existing: Record<string, unknown> | undefined,
  crossType: boolean,
): Record<string, unknown> {
  const aliases =
    d.aliases ?? (existing?.aliases as (string | number)[] | undefined)
  const meta: Record<string, unknown> = {}
  if (d.type === 'token') meta.symbol = d.symbol
  meta.name = d.name
  if (d.type === 'chain' && d.chainId !== undefined) meta.chainId = d.chainId
  if (crossType || existing?.crossType === true) meta.crossType = true
  if (brandColor) meta.brandColor = brandColor
  if (aliases && aliases.length > 0) {
    meta.aliases = aliases.map((a) => toNumber(a, d.type))
  }
  if (existing?.bundle !== undefined) meta.bundle = existing.bundle
  if (d.type === 'token') {
    const addresses =
      d.addresses ?? (existing?.addresses as TokenAddresses | undefined)
    if (addresses && Object.keys(addresses).length > 0) {
      meta.addresses = addresses
    }
  }
  return meta
}

// On update an omitted draft field keeps the icon's existing value.
function withExisting(
  d: ParsedDraft,
  existing: Record<string, unknown> | undefined,
): ParsedDraft {
  if (!existing) return d
  const out = { ...d }
  if (d.type === 'token' && out.symbol === undefined) {
    out.symbol = existing.symbol as string | undefined
  }
  if (d.type === 'token' && out.addresses === undefined) {
    out.addresses = existing.addresses as TokenAddresses | undefined
  }
  if (d.type === 'chain' && out.chainId === undefined) {
    out.chainId = existing.chainId as number | undefined
  }
  out.aliases ??= existing.aliases as (string | number)[] | undefined
  out.brandColor ??= existing.brandColor as string | undefined
  return out
}

export function buildIcon(input: BuildInput): BuildResult {
  const { catalogue, update } = input
  const existing = update && input.committed ? input.existingMeta : undefined
  const draft = withExisting(input.draft, existing)
  const fixes: string[] = []
  const warnings: string[] = []
  const collisions = checkCollisions(draft, catalogue, update, input.committed)
  const errors = [...collisions.errors]
  warnings.push(...collisions.warnings)

  const fullLabel = `${draft.id}_full.svg`
  const monoLabel = `${draft.id}_mono.svg`
  const fullSrc =
    input.fullSource === undefined
      ? undefined
      : prepareSource(input.fullSource, fullLabel, fixes, errors)
  if (input.fullSource === undefined && input.existingFull === undefined) {
    errors.push(`${fullLabel}: no full artwork in the draft or in HEAD`)
  }

  // Create derives the mono unless one is supplied. Update keeps the existing
  // mono (a hand-made one must survive a rename) unless the draft supplies a
  // new one or asks for a re-derivation.
  const monoAutoDerived =
    input.monoSource === undefined && (!update || draft.deriveMono === true)
  const monoSrc =
    input.monoSource === undefined
      ? undefined
      : prepareSource(input.monoSource, monoLabel, fixes, errors)
  if (!monoAutoDerived && input.monoSource === undefined) {
    if (input.existingMono === undefined) {
      errors.push(`${monoLabel}: no mono in HEAD to keep; supply "mono"`)
    }
  }
  if (errors.length > 0) return { ok: false, errors }

  const fullSvg = fullSrc
    ? processSvg(
        fullSrc.svg,
        fullSrc.box,
        `${draft.id}_full`,
        false,
        fixes,
        errors,
      )
    : input.existingFull
  if (fullSvg === undefined) return { ok: false, errors }

  let monoSvg: string | undefined
  if (monoSrc) {
    // One placement for both variants when they share a coordinate system, so
    // they stay registered. A mono drawn on another canvas is placed by its
    // own content bounds.
    const box =
      fullSrc && sameCanvas(fullSrc.canvas, monoSrc.canvas)
        ? fullSrc.box
        : monoSrc.box
    monoSvg = processSvg(
      monoSrc.svg,
      box,
      `${draft.id}_mono`,
      true,
      fixes,
      errors,
    )
  } else if (monoAutoDerived) {
    try {
      // Derived from the shipped full art, so it is registered with it by
      // construction. The full's own id prefix is stripped; SVGO re-prefixes.
      const derived = deriveMono(fullSvg.replaceAll(`${draft.id}_full__`, ''))
      monoSvg = processSvg(
        derived,
        undefined,
        `${draft.id}_mono`,
        true,
        fixes,
        errors,
      )
      fixes.push(
        'derived the mono from the full art: dark and coloured fills became currentColor, light fills became knockouts',
      )
    } catch (e) {
      if (!(e instanceof DeriveError)) throw e
      errors.push(`${monoLabel}: ${e.message}`)
    }
  } else {
    monoSvg = input.existingMono
  }
  if (errors.length > 0 || monoSvg === undefined) {
    return { ok: false, errors }
  }

  if (fullSrc || monoSrc || monoAutoDerived) {
    const flat = checkMonoSeparation(fullSvg, monoSvg)
    if (flat) return { ok: false, errors: [`${monoLabel}: ${flat}`] }
  }

  if (monoAutoDerived) {
    warnings.push(
      'mono was auto-derived from the full artwork. Review it at 16px.',
    )
  } else if (update && fullSrc && input.monoSource === undefined) {
    warnings.push(
      'full artwork was replaced and the existing mono was kept untouched. Supply "mono" or set "deriveMono": true if it no longer matches.',
    )
  }
  if (draft.type === 'chain' && draft.chainId === undefined) {
    warnings.push('chain has no chainId; it will not resolve by chain id')
  }

  let brandColor = draft.brandColor
  if (!brandColor) {
    brandColor = dominantColor(fullSvg, { luminanceGate: false })
    if (brandColor)
      fixes.push(`brandColor ${brandColor} taken from the artwork`)
    else warnings.push('no brandColor given and none could be derived')
  }

  const mode = update ? 'update' : 'create'
  return {
    ok: true,
    built: {
      type: draft.type,
      id: draft.id,
      mode,
      fullSvg,
      monoSvg,
      metadata: buildMetadata(
        draft,
        brandColor,
        existing,
        collisions.crossType,
      ),
      changeset: formatChangeset(draft, mode),
      fixes,
      warnings,
      monoAutoDerived,
      fullKept: fullSrc === undefined,
      monoKept: !monoSrc && !monoAutoDerived,
    },
  }
}
