// Text artifacts for a prepared icon: the PR body draft and the preview
// sheet. Pure string builders; the CLI renders the sheet with resvg.

import type { BuiltIcon } from './icon-build.ts'
import type { ParsedDraft } from './icon-draft.ts'

const cell = (s: string) => s.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ')

// What was done to the art, said precisely: the full art is only placed and
// optimised, but a derived mono is a recolouring and must not be described as
// unaltered.
function provenance(built: BuiltIcon): string {
  const full = built.fullKept
    ? 'The full artwork is unchanged.'
    : 'The full artwork was fetched from the sources above and only repositioned onto the 32x32 canvas and optimised. It was not traced or redrawn.'
  const mono = built.monoAutoDerived
    ? 'The mono was derived mechanically from the full artwork. Dark and coloured shapes became `currentColor` and light shapes became knockouts, so the mono is a derivative of the official mark. No geometry was traced, redrawn, or changed.'
    : built.monoKept
      ? 'The mono is unchanged.'
      : 'The mono was supplied from the sources above and only repositioned, recoloured to `currentColor` and optimised.'
  return `${full} ${mono}`
}

export function renderPrBody(draft: ParsedDraft, built: BuiltIcon): string {
  const meta = built.metadata
  const rows: [string, string][] = [['id', `\`${built.id}\``]]
  if (typeof meta.symbol === 'string') rows.push(['symbol', meta.symbol])
  if (meta.chainId !== undefined) rows.push(['chainId', String(meta.chainId)])
  if (Array.isArray(meta.aliases))
    rows.push(['aliases', meta.aliases.join(', ')])
  if (typeof meta.brandColor === 'string') {
    rows.push(['brandColor', `\`${meta.brandColor}\``])
  }
  if (meta.crossType === true) rows.push(['crossType', 'true'])

  const table = (head: string[], body: string[][]) =>
    [
      `| ${head.join(' | ')} |`,
      `| ${head.map(() => '---').join(' | ')} |`,
      ...body.map((r) => `| ${r.map(cell).join(' | ')} |`),
    ].join('\n')

  const list = (title: string, items: string[]) =>
    items.length ? `\n${title}\n${items.map((i) => `- ${i}`).join('\n')}\n` : ''

  const verb = built.mode === 'create' ? 'New' : 'Updated'
  const monoNote = built.monoAutoDerived
    ? '\n> **Warning:** the mono variant was auto-derived from the full artwork (`monoAutoDerived: true`). Check it at small sizes before merging.\n'
    : ''

  return `## Why

${verb} ${draft.type} icon for ${draft.name}, prepared from the official artwork listed below.

## ${verb} ${draft.type} icon: ${draft.name}

${table(['field', 'value'], rows)}

### Sources

${table(
  ['url', 'note'],
  draft.sources.map((s) => [s.url, s.note ?? '']),
)}
${monoNote}${list('Auto-fixes applied by `pnpm icon:add`:', built.fixes)}${list('Warnings:', built.warnings)}
${provenance(built)}

Attestation (maintainer):

- [ ] I have the right to contribute these marks. They are faithful, unaltered, official representations, distributed for identification (nominative use) only under the terms in [NOTICE](https://github.com/bgd-labs/icons/blob/main/NOTICE).

Maintainer checklist:

- [ ] Artwork matches the official mark (full + mono), as rendered in the file diff
- [ ] Metadata is correct (symbol / chainId / aliases / brandColor)
- [ ] CI passes. It runs the full \`pnpm validate\` pipeline on this PR
`
}

export const PREVIEW_SIZES = [16, 32, 64] as const
export const PREVIEW_ZOOM = 4
const PAD = 16

export const PREVIEW_PANELS = [
  { bg: '#ffffff', ink: '#111111' },
  { bg: '#14161a', ink: '#eeeeee' },
] as const

export function previewInk(svg: string, ink: string): string {
  return svg.replace(/currentColor/g, ink)
}

/**
 * The preview sheet: two panels (light, dark) side by side, each with the
 * full variant on top and the mono variant below at 16, 32 and 64 px. Each
 * cell is a PNG rendered at its true pixel size and enlarged without
 * smoothing, so pixel-level legibility at 16px is visible. `pngs` is indexed
 * [panel][variant 0=full 1=mono][size index] as base64 PNG.
 */
export function composePreviewSheet(pngs: string[][][]): {
  svg: string
  width: number
  height: number
} {
  const z = PREVIEW_ZOOM
  const colW = PREVIEW_SIZES.reduce<number>((n, s) => n + s * z + PAD, PAD)
  const rowH = 64 * z + PAD
  const width = colW * PREVIEW_PANELS.length
  const height = rowH * 2 + PAD
  const parts: string[] = []
  PREVIEW_PANELS.forEach((panel, p) => {
    parts.push(
      `<rect x="${p * colW}" y="0" width="${colW}" height="${height}" fill="${panel.bg}"/>`,
    )
    for (let v = 0; v < 2; v++) {
      let x = p * colW + PAD
      PREVIEW_SIZES.forEach((size, i) => {
        const y = PAD + v * rowH + (64 * z - size * z) / 2
        parts.push(
          `<image x="${x}" y="${y}" width="${size * z}" height="${size * z}" image-rendering="optimizeSpeed" href="data:image/png;base64,${pngs[p][v][i]}"/>`,
        )
        x += size * z + PAD
      })
    }
  })
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${parts.join('')}</svg>`,
    width,
    height,
  }
}

/**
 * The follow-up steps printed in the `pnpm icon:add` report, filled in for
 * this icon. Kept here, next to the PR body, so the commands cannot drift
 * from the files the tool writes.
 */
export function nextSteps(
  draft: ParsedDraft,
  built: BuiltIcon,
  paths: { preview: string; prBody: string },
): string[] {
  const slug = `${built.type}-${built.id}`
  const title =
    built.mode === 'create'
      ? `feat: add ${draft.name} ${built.type} icon`
      : `fix: update ${draft.name} ${built.type} icon`
  const look = built.monoAutoDerived
    ? 'The mono was derived mechanically (gradients averaged, fine detail can vanish at 16px, and its polarity is not checked): compare the mono row with the full row detail by detail, and if it reads badly supply an official single-colour logo as "mono" and re-run.'
    : 'Compare the mono row with the full row detail by detail.'
  return [
    `Open ${paths.preview} and look at it: light panel left, dark right; full row on top, mono below, at 16/32/64 px. Check the full art is not cropped, off-centre or on a visible square. ${look}`,
    'pnpm build && pnpm exec vitest run && pnpm format:check',
    `git add assets .changeset && git commit -m ${JSON.stringify(title)}`,
    `git push -u origin icon/${slug} && gh pr create --title ${JSON.stringify(title)} --body-file ${paths.prBody}  (leave the attestation box unchecked: only the maintainer can attest; the preview PNG stays local)`,
  ]
}
