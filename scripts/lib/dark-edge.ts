// Whether an icon's outer edge disappears on a dark background. generate.ts
// stores the answer as `IconMeta.darkEdge`, and renderers draw a faint
// hairline around those icons on dark surfaces (ADR 0009). The art itself
// is never changed.
//
// The icon is rendered and every opaque pixel on its silhouette edge is
// compared with a dark reference surface. When most of the edge is too close
// to that surface to see, the outline is lost: either the whole mark is dark
// (Robinhood), or a dark disc carries a light mark (Tempo).

import { Resvg } from '@resvg/resvg-js'

const SIZE = 64
// The dark surface the check measures against (Tailwind gray-900).
const SURFACE: Rgb = [17, 24, 39]
// Below this WCAG contrast ratio an edge pixel counts as invisible.
const MIN_CONTRAST = 1.6
// More than this share of invisible edge pixels flags the icon.
const MAX_LOST_EDGE = 0.5

type Rgb = [number, number, number]

function channel(c: number): number {
  const s = c / 255
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}

function luminance([r, g, b]: Rgb): number {
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

const SURFACE_LUMINANCE = luminance(SURFACE)

function contrast(rgb: Rgb): number {
  const l = luminance(rgb)
  const hi = Math.max(l, SURFACE_LUMINANCE)
  const lo = Math.min(l, SURFACE_LUMINANCE)
  return (hi + 0.05) / (lo + 0.05)
}

/** Share of the silhouette edge that cannot be seen on a dark surface. */
export function lostEdgeShare(svg: string): number {
  const px = new Resvg(svg, { fitTo: { mode: 'width', value: SIZE } }).render()
    .pixels
  const opaque = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < SIZE && y < SIZE && px[(y * SIZE + x) * 4 + 3] > 128
  let edge = 0
  let lost = 0
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      if (!opaque(x, y)) continue
      const onEdge =
        !opaque(x - 1, y) ||
        !opaque(x + 1, y) ||
        !opaque(x, y - 1) ||
        !opaque(x, y + 1)
      if (!onEdge) continue
      const i = (y * SIZE + x) * 4
      const a = px[i + 3] / 255
      // resvg returns premultiplied pixels; divide the alpha back out.
      const rgb: Rgb = [px[i] / a, px[i + 1] / a, px[i + 2] / a]
      edge++
      if (contrast(rgb) < MIN_CONTRAST) lost++
    }
  }
  return edge === 0 ? 0 : lost / edge
}

export function hasDarkEdge(svg: string): boolean {
  return lostEdgeShare(svg) > MAX_LOST_EDGE
}
