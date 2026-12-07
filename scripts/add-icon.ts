#!/usr/bin/env tsx

// pnpm icon:add <draft.json> [--update]
//
// Turns a draft (metadata + paths to vector source SVGs + provenance URLs)
// into a reviewable icon: the asset triplet, a changeset, a preview PNG and a
// PR body. Everything decision-like lives in scripts/lib/icon-*.ts as pure
// functions; this file only reads, writes and reports.
//
// ICONS_ASSETS_DIR redirects the asset tree (as for validate/generate). The
// changeset and preview output then land beside that tree, never in the repo.

import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'fs'
import { tmpdir } from 'os'
import { basename, dirname, relative, resolve } from 'path'
import { fileURLToPath } from 'url'
import { Resvg } from '@resvg/resvg-js'
import { format, resolveConfig } from 'prettier'
import { branchWarnings, readBaseline } from './lib/baseline.ts'
import { ASSETS_DIR, assetDir, loadMetaCatalogue } from './lib/catalogue.ts'
import { assetDirFor, buildIcon } from './lib/icon-build.ts'
import type { BuiltIcon } from './lib/icon-build.ts'
import { parseDraft } from './lib/icon-draft.ts'
import type { ParsedDraft } from './lib/icon-draft.ts'
import {
  composePreviewSheet,
  nextSteps,
  PREVIEW_PANELS,
  PREVIEW_SIZES,
  previewInk,
  renderPrBody,
} from './lib/icon-report.ts'
import { setupSvgEnv, validateSvgFile } from './lib/validate-svg.ts'

const TOOL_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const OUT_ROOT = process.env.ICONS_ASSETS_DIR
  ? dirname(ASSETS_DIR)
  : process.cwd()
const MAX_SOURCE_BYTES = 2 * 1024 * 1024

class UserError extends Error {}

function readSource(draftDir: string, path: string, label: string): string {
  const abs = resolve(draftDir, path)
  if (!existsSync(abs)) throw new UserError(`${label} file not found: ${abs}`)
  if (statSync(abs).size > MAX_SOURCE_BYTES) {
    throw new UserError(`${label} file is larger than 2 MB: ${abs}`)
  }
  return readFileSync(abs, 'utf-8')
}

async function formatJson(meta: Record<string, unknown>): Promise<string> {
  const config = await resolveConfig(resolve(TOOL_ROOT, 'asset.json'))
  return format(JSON.stringify(meta), { ...config, parser: 'json' })
}

function render(svg: string, size: number): Buffer {
  return Buffer.from(
    new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render().asPng(),
  )
}

function renderPreview(built: BuiltIcon): Buffer {
  const pngs = PREVIEW_PANELS.map((panel) =>
    [built.fullSvg, previewInk(built.monoSvg, panel.ink)].map((svg) =>
      PREVIEW_SIZES.map((size) => render(svg, size).toString('base64')),
    ),
  )
  const sheet = composePreviewSheet(pngs)
  return Buffer.from(new Resvg(sheet.svg).render().asPng())
}

// The same per-file pipeline `pnpm validate --check` runs, including the
// jsdom sanitizer parity gate, on a scratch copy so a failure leaves assets/
// untouched.
function validateBuilt(built: BuiltIcon): string[] {
  setupSvgEnv()
  const scratch = mkdtempSync(resolve(tmpdir(), 'icon-add-'))
  try {
    const errors: string[] = []
    for (const [suffix, svg, isMono] of [
      ['full', built.fullSvg, false],
      ['mono', built.monoSvg, true],
    ] as const) {
      const svgPath = resolve(scratch, `${built.id}_${suffix}.svg`)
      writeFileSync(svgPath, svg)
      const r = validateSvgFile(
        { svgPath, prefix: `${built.id}_${suffix}`, isMono },
        false,
      )
      for (const e of r.errors) {
        errors.push(`${basename(e.file)}: ${e.message}`)
      }
    }
    return errors
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
}

function write(path: string, content: string | Buffer): string {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, content)
  const rel = relative(process.cwd(), path)
  return rel.startsWith('..') ? path : rel
}

async function run(draftPath: string, update: boolean) {
  const abs = resolve(draftPath)
  if (!existsSync(abs)) throw new UserError(`Draft not found: ${abs}`)
  let raw: unknown
  try {
    raw = JSON.parse(readFileSync(abs, 'utf-8'))
  } catch (e) {
    throw new UserError(
      `Draft is not valid JSON: ${e instanceof Error ? e.message : String(e)}`,
    )
  }
  const parsed = parseDraft(raw, { update })
  if (!parsed.ok) return { ok: false as const, errors: parsed.errors }
  const draft: ParsedDraft = parsed.value

  const draftDir = dirname(abs)
  const metaPath = resolve(
    assetDir(assetDirFor(draft.type)),
    `${draft.id}.json`,
  )
  const baseline = (file: string) =>
    readBaseline(resolve(dirname(metaPath), file), {
      redirected: !!process.env.ICONS_ASSETS_DIR,
    })
  const baselineMeta = baseline(`${draft.id}.json`)
  const result = buildIcon({
    draft,
    fullSource: draft.full && readSource(draftDir, draft.full, 'full'),
    monoSource: draft.mono && readSource(draftDir, draft.mono, 'mono'),
    catalogue: loadMetaCatalogue(),
    update,
    committed: baselineMeta !== undefined,
    existingFull: baseline(`${draft.id}_full.svg`),
    existingMono: baseline(`${draft.id}_mono.svg`),
    existingMeta: baselineMeta && JSON.parse(baselineMeta),
  })
  if (!result.ok) return result
  const { built } = result

  const invalid = validateBuilt(built)
  if (invalid.length > 0) return { ok: false as const, errors: invalid }

  const dir = assetDir(assetDirFor(draft.type))
  const slug = `${built.type}-${built.id}`
  const previews = resolve(OUT_ROOT, '.icon-previews')
  const files = [
    write(resolve(dir, `${built.id}_full.svg`), built.fullSvg),
    write(resolve(dir, `${built.id}_mono.svg`), built.monoSvg),
    write(resolve(dir, `${built.id}.json`), await formatJson(built.metadata)),
    write(resolve(OUT_ROOT, '.changeset', `icon-${slug}.md`), built.changeset),
  ]
  const preview = write(resolve(previews, `${slug}.png`), renderPreview(built))
  const prBody = write(
    resolve(previews, `${slug}.pr.md`),
    renderPrBody(draft, built),
  )

  const branch = process.env.ICONS_ASSETS_DIR
    ? []
    : branchWarnings(TOOL_ROOT, `icon/${slug}`)

  return {
    ok: true as const,
    type: built.type,
    id: built.id,
    mode: built.mode,
    files,
    fixes: built.fixes,
    warnings: [...built.warnings, ...branch],
    monoAutoDerived: built.monoAutoDerived,
    preview,
    prBody,
    next: nextSteps(draft, built, { preview, prBody }),
  }
}

async function main() {
  const args = process.argv.slice(2)
  const update = args.includes('--update')
  const [draftPath] = args.filter((a) => !a.startsWith('--'))
  if (!draftPath) {
    console.error('Usage: pnpm icon:add <draft.json> [--update]')
    process.exit(2)
  }
  try {
    const report = await run(draftPath, update)
    console.log(JSON.stringify(report, null, 2))
    process.exit(report.ok ? 0 : 1)
  } catch (e) {
    if (!(e instanceof UserError)) throw e
    console.log(JSON.stringify({ ok: false, errors: [e.message] }, null, 2))
    process.exit(1)
  }
}

void main()
