// Maps an arbitrary source SVG onto the repo's 32x32 canvas. No raster
// tracing, no redrawing: the source geometry is wrapped in one transform
// group, so the artwork stays byte-faithful apart from placement. The group
// scales the visible content bounds so the longer side spans 32, matching the
// full-bleed placement of the existing assets.

import { Resvg } from '@resvg/resvg-js'

const CANVAS = 32

export class FitError extends Error {}

// Content that cannot be scaled as vector geometry, or that the runtime
// sanitizer would strip. Rejected up front with an actionable message.
const REJECTED = [
  ['image', 'embedded raster or linked image'],
  ['text', 'live text, convert glyphs to outlines in the source'],
  ['script', 'script'],
  ['foreignObject', 'foreignObject'],
] as const

const ROOT_RE = /<svg\b((?:[^>"']|"[^"]*"|'[^']*')*)>/i
const ATTR_RE = /([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g

export interface Canvas {
  x: number
  y: number
  w: number
  h: number
}

export type Attrs = [string, string][]

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
}

function decodeEntities(v: string): string {
  return v.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (m, dec, hex, name) => {
    if (name) return ENTITIES[name] ?? m
    const code = dec ? Number(dec) : parseInt(hex, 16)
    return code <= 0x10ffff ? String.fromCodePoint(code) : m
  })
}

export const escapeAttr = (v: string) =>
  v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

// Values are decoded here and re-escaped on output, so a source quoted with
// either quote style round-trips without double-escaping its entities.
export function parseAttrs(src: string): Attrs {
  return Array.from(src.matchAll(ATTR_RE), (m) => [
    m[1],
    decodeEntities(m[2] ?? m[3]),
  ])
}

function parseLength(v: string | undefined): number | undefined {
  const m = v?.trim().match(/^(\d+(?:\.\d+)?|\.\d+)(?:px)?$/)
  return m ? parseFloat(m[1]) : undefined
}

function splitRoot(svg: string) {
  const m = ROOT_RE.exec(svg)
  if (!m) throw new FitError('No <svg> root element found')
  const end = svg.lastIndexOf('</svg>')
  if (m[1].trimEnd().endsWith('/') || end < m.index + m[0].length) {
    throw new FitError('The <svg> root has no content')
  }
  return {
    attrs: parseAttrs(m[1]),
    inner: svg.slice(m.index + m[0].length, end),
  }
}

function readCanvas(attrs: Attrs): Canvas {
  const get = (k: string) => attrs.find(([n]) => n === k)?.[1]
  const vb = get('viewBox')
  if (vb !== undefined) {
    const n = vb
      .trim()
      .split(/[\s,]+/)
      .map(Number)
    if (
      n.length !== 4 ||
      n.some((v) => !Number.isFinite(v)) ||
      n[2] <= 0 ||
      n[3] <= 0
    ) {
      throw new FitError(`Unusable viewBox "${vb}"`)
    }
    return { x: n[0], y: n[1], w: n[2], h: n[3] }
  }
  const w = parseLength(get('width'))
  const h = parseLength(get('height'))
  if (w && h) return { x: 0, y: 0, w, h }
  throw new FitError(
    'Source has no viewBox and no plain px width/height to size it from',
  )
}

const round = (n: number) => String(+n.toFixed(4))

export interface Fitted {
  svg: string
  /** False when the source was already a 32x32 canvas and moved untouched. */
  rescaled: boolean
}

const NOT_ROOT_GEOMETRY = ['viewBox', 'width', 'height', 'x', 'y']

function rootAttrs(attrs: Attrs): Attrs {
  const kept = attrs.filter(([n]) => !NOT_ROOT_GEOMETRY.includes(n))
  if (!kept.some(([n]) => n === 'xmlns')) {
    kept.unshift(['xmlns', 'http://www.w3.org/2000/svg'])
  }
  return kept
}

const serialise = (attrs: Attrs) =>
  attrs.map(([n, v]) => `${n}="${escapeAttr(v)}"`).join(' ')

function rejectUnfittable(svg: string) {
  for (const [tag, what] of REJECTED) {
    if (new RegExp(`<${tag}[\\s/>]`, 'i').test(svg)) {
      throw new FitError(
        `Source contains <${tag}> (${what}). Provide a pure vector SVG; this tool never traces or redraws.`,
      )
    }
  }
}

/** The source's own coordinate canvas (viewBox, else px width/height). */
export function sourceCanvas(svg: string): Canvas {
  return readCanvas(splitRoot(svg).attrs)
}

const PROBE_PX = 1024
const MIN_ALPHA = 16

/**
 * The visible content bounds, in source user units. Measured on a render
 * rather than from geometry, so invisible rects, `fill="none"` frames and
 * clipped-away parts do not inflate it. Accurate to about 1/1024 of the
 * source canvas.
 */
export function contentBox(svg: string): Canvas {
  rejectUnfittable(svg)
  const { attrs, inner } = splitRoot(svg)
  const c = readCanvas(attrs)
  const probe = `<svg ${serialise(rootAttrs(attrs))} viewBox="${c.x} ${c.y} ${c.w} ${c.h}">${inner}</svg>`
  let r
  try {
    r = new Resvg(probe, {
      fitTo:
        c.w >= c.h
          ? { mode: 'width', value: PROBE_PX }
          : { mode: 'height', value: PROBE_PX },
    }).render()
  } catch (e) {
    throw new FitError(
      `Source could not be rendered to measure it: ${e instanceof Error ? e.message : String(e)}`,
    )
  }
  const { width: W, height: H, pixels } = r
  let x0 = W
  let y0 = H
  let x1 = -1
  let y1 = -1
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (pixels[(y * W + x) * 4 + 3] < MIN_ALPHA) continue
      if (x < x0) x0 = x
      if (x > x1) x1 = x
      if (y < y0) y0 = y
      if (y > y1) y1 = y
    }
  }
  if (x1 < 0) throw new FitError('Source renders nothing visible')
  const kx = c.w / W
  const ky = c.h / H
  return {
    x: c.x + x0 * kx,
    y: c.y + y0 * ky,
    w: (x1 + 1 - x0) * kx,
    h: (y1 + 1 - y0) * ky,
  }
}

// A transform within these bounds of the identity is not worth a wrapper
// group: the art is already placed.
const IDENTITY_SCALE = 0.005
const IDENTITY_SHIFT = 0.1

/**
 * Wrap the source geometry in one transform that scales `box` (default: the
 * source canvas) so its longer side spans the 32x32 canvas, centred, aspect
 * preserved. Pass the same box for a full and a mono source that share a
 * coordinate system and the two stay registered.
 */
export function fitWithReport(svg: string, box?: Canvas): Fitted {
  rejectUnfittable(svg)
  const { attrs, inner } = splitRoot(svg)
  const b = box ?? readCanvas(attrs)
  if (!b.w || !b.h) throw new FitError('Content bounds have no area')

  const root = `${serialise(rootAttrs(attrs))} viewBox="0 0 ${CANVAS} ${CANVAS}" width="${CANVAS}" height="${CANVAS}"`
  const s = Math.min(CANVAS / b.w, CANVAS / b.h)
  const tx = (CANVAS - b.w * s) / 2 - b.x * s
  const ty = (CANVAS - b.h * s) / 2 - b.y * s
  if (
    Math.abs(s - 1) < IDENTITY_SCALE &&
    Math.abs(tx) < IDENTITY_SHIFT &&
    Math.abs(ty) < IDENTITY_SHIFT
  ) {
    return { svg: `<svg ${root}>${inner}</svg>`, rescaled: false }
  }
  return {
    svg: `<svg ${root}><g transform="translate(${round(tx)} ${round(ty)}) scale(${round(s)})">${inner}</g></svg>`,
    rescaled: true,
  }
}

/**
 * Drop a backing rect that fills the SOURCE canvas. Must run before
 * fitWithReport: afterwards the rect is no longer 32x32 and the repo's
 * dropFullCanvasBackgrounds cannot recognise it. Returns the input
 * unchanged when there is none.
 */
export function dropSourceCanvasRect(svg: string): string {
  let canvas: Canvas
  try {
    canvas = readCanvas(splitRoot(svg).attrs)
  } catch {
    return svg
  }
  const spans = (v: string | undefined, want: number) =>
    v === '100%' || parseLength(v) === want
  const origin = (v: string | undefined, want: number) =>
    v === undefined ? want === 0 : parseLength(v) === want

  return svg
    .split(/(<defs[\s\S]*?<\/defs>)/g)
    .map((part) => {
      if (part.startsWith('<defs')) return part
      return part.replace(/<rect\b[^>]*?\/?>/g, (tag) => {
        const a = Object.fromEntries(parseAttrs(tag))
        const badge =
          a.rx !== undefined || a.ry !== undefined || a.transform !== undefined
        const isBackground =
          !badge &&
          spans(a.width, canvas.w) &&
          spans(a.height, canvas.h) &&
          origin(a.x, canvas.x) &&
          origin(a.y, canvas.y)
        return isBackground ? '' : tag
      })
    })
    .join('')
}
