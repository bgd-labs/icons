// Composes a 32x32 token SVG inside a 32x32 frame SVG using the exact slot
// geometry of packages/react/src/frames.ts (`SLOT_RATIO = 0.8125`, i.e. 26px
// centered inside 32px -> translate(3 3) scale(0.8125)).
//
// All SVG element IDs and internal references (url(#...), href="#...") are
// namespaced per layer so <defs> gradients, clipPaths, or masks from the
// token and frame never collide.

import { extractSvgInner } from '../svg-to-jsx'

const SLOT_RATIO = 0.8125
const SLOT_OFFSET = (32 - 32 * SLOT_RATIO) / 2 // 3

function namespaceIds(svgInner: string, prefix: string): string {
  const ids = new Set<string>()
  const idDeclRe = /\bid="([^"]+)"/g
  let m: RegExpExecArray | null
  while ((m = idDeclRe.exec(svgInner)) !== null) {
    if (m[1]) ids.add(m[1])
  }
  if (ids.size === 0) return svgInner

  let out = svgInner
  for (const id of ids) {
    const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const next = `${prefix}_${id}`
    out = out
      .replace(new RegExp(`\\bid="${escaped}"`, 'g'), `id="${next}"`)
      .replace(new RegExp(`url\\(#${escaped}\\)`, 'g'), `url(#${next})`)
      .replace(
        new RegExp(`((?:xlink:)?href=")#${escaped}(")`, 'g'),
        `$1#${next}$2`,
      )
  }
  return out
}

function extractRootFill(svg: string): string | null {
  const openTag = svg.match(/<svg\b[^>]*>/)?.[0]
  if (!openTag) return null
  const m = openTag.match(/\bfill="([^"]+)"/)
  return m?.[1] ?? null
}

/**
 * Produces a standalone 32x32 SVG with `iconSvg` scaled into the 26x26 center
 * slot and `frameSvg` layered above it.
 */
export function composeFramedSvg(
  iconSvg: string,
  frameSvg: string,
  prefix = 'cf',
): string {
  const iconInner = namespaceIds(extractSvgInner(iconSvg), `${prefix}_i`)
  const frameInner = namespaceIds(extractSvgInner(frameSvg), `${prefix}_f`)

  const iconFill = extractRootFill(iconSvg)
  const frameFill = extractRootFill(frameSvg)

  const iconFillAttr =
    iconFill && iconFill !== 'none' ? ` fill="${iconFill}"` : ''
  const frameNode =
    frameFill && frameFill !== 'none'
      ? `<g fill="${frameFill}">${frameInner}</g>`
      : frameInner

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32" fill="none">` +
    `<g transform="translate(${SLOT_OFFSET} ${SLOT_OFFSET}) scale(${SLOT_RATIO})"${iconFillAttr}>${iconInner}</g>` +
    `${frameNode}` +
    `</svg>`
  )
}
