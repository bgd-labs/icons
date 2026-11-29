// Hard gate for `pnpm icon:add`: a mono must keep the full art's light interior
// and its dark interior apart. A mono that paints both the same (a white glyph
// turned into the same solid as its disc) is a blob at 16px.
//
// Polarity is free. The repo has monos that are ink-on-nothing and monos that
// are a currentColor disc with the glyph knocked out (link, uni, ...), so the
// gate asks only that opacity differs between the two regions, not which one
// is transparent.

import { Resvg } from '@resvg/resvg-js'
import { isLight } from './mono-derive.ts'

const SIZE = 128
const OPAQUE = 128
const MIN_REGION = 0.01

export interface Separation {
  /** Opaque share of the mono over the full art's light pixels. */
  light: number
  /** Opaque share of the mono over the full art's non-light pixels. */
  dark: number
  /** Absolute difference of the two; 1 is a clean split, 0 a flat blob. */
  separation: number
  /** False when one region is too small for the comparison to mean anything. */
  judged: boolean
}

export function measureSeparation(
  fullSvg: string,
  monoSvg: string,
): Separation {
  const render = (svg: string) =>
    new Resvg(svg, { fitTo: { mode: 'width', value: SIZE } }).render().pixels
  const full = render(fullSvg)
  const mono = render(monoSvg.replace(/currentColor/g, '#000'))
  let silhouette = 0
  const n = { light: 0, dark: 0 }
  const filled = { light: 0, dark: 0 }
  for (let p = 0; p < SIZE * SIZE; p++) {
    const i = p * 4
    if (full[i + 3] < OPAQUE) continue
    silhouette++
    const region = isLight([full[i], full[i + 1], full[i + 2]])
      ? 'light'
      : 'dark'
    n[region]++
    if (mono[i + 3] >= OPAQUE) filled[region]++
  }
  const share = (r: 'light' | 'dark') => (n[r] === 0 ? 0 : filled[r] / n[r])
  const light = share('light')
  const dark = share('dark')
  return {
    light,
    dark,
    separation: Math.abs(light - dark),
    judged:
      silhouette > 0 &&
      n.light / silhouette >= MIN_REGION &&
      n.dark / silhouette >= MIN_REGION,
  }
}

// Chosen from the 154 existing triplets whose full art has both a light and a
// dark region of at least 1% of its silhouette: their separation runs from
// 0.26 (crv) to 1.0, 100 of them above 0.9. A flattened blob scores about 0.
export const MIN_SEPARATION = 0.2

/** A message when the mono flattens the full art's light and dark regions. */
export function checkMonoSeparation(
  fullSvg: string,
  monoSvg: string,
): string | undefined {
  const m = measureSeparation(fullSvg, monoSvg)
  if (!m.judged || m.separation >= MIN_SEPARATION) return undefined
  const pct = (n: number) => `${Math.round(n * 100)}%`
  return `Mono flattens the artwork: over the full art's light areas it is ${pct(m.light)} opaque, over its dark areas ${pct(m.dark)}. The two must differ by at least ${pct(MIN_SEPARATION)}, so light detail (a white glyph on a coloured disc) shows as a knockout or the ink shows against nothing. Supply a mono SVG that does this.`
}
