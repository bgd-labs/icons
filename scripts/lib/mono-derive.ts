// Mechanical mono derivation for `pnpm icon:add`. No redrawing: every shape of
// the full art is kept as it is, only its paint changes.
//
//   dark or coloured fill   -> currentColor
//   light (near-white) fill -> a knockout, never ink
//
// Knockouts respect paint order. A light shape removes ink painted BEFORE it
// and leaves ink painted after it alone, so the ink is emitted in runs and a
// run is wrapped in a `<mask>` that holes out the light shapes drawn later.
// Masks live in <defs> (validators exempt it) and their ids are bare here, so
// SVGO's prefixIds gives them the per-asset prefix like every other id.
//
// A white backing disc is the common case: it is painted first, nothing
// precedes it, so it simply disappears.
//
// Input is the SHIPPED full SVG (32x32, SVGO-optimised) with its own id
// prefix already stripped by the caller.

import { escapeAttr, parseAttrs } from './fit-svg.ts'

export class DeriveError extends Error {}

interface El {
  name: string
  attrs: Record<string, string>
  children: El[]
}

const TOKEN_RE =
  /<!--[\s\S]*?-->|<\/([\w:-]+)\s*>|<([\w:-]+)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/g

function parse(svg: string): El {
  const root: El = { name: '#root', attrs: {}, children: [] }
  const stack = [root]
  for (const m of svg.matchAll(TOKEN_RE)) {
    const top = stack[stack.length - 1]
    if (m[1] !== undefined) {
      if (stack.length > 1) stack.pop()
    } else if (m[2] !== undefined) {
      const el: El = {
        name: m[2],
        attrs: Object.fromEntries(parseAttrs(m[3])),
        children: [],
      }
      top.children.push(el)
      if (m[4] !== '/') stack.push(el)
    }
  }
  const svgEl = root.children.find((c) => c.name === 'svg')
  if (!svgEl) throw new DeriveError('No <svg> root in the full artwork')
  return svgEl
}

const attrString = (attrs: Record<string, string>) =>
  Object.entries(attrs)
    .map(([n, v]) => ` ${n}="${escapeAttr(v)}"`)
    .join('')

function emit(el: El): string {
  return el.children.length === 0
    ? `<${el.name}${attrString(el.attrs)}/>`
    : `<${el.name}${attrString(el.attrs)}>${el.children.map(emit).join('')}</${el.name}>`
}

const SHAPES = new Set([
  'path',
  'circle',
  'ellipse',
  'rect',
  'polygon',
  'polyline',
  'line',
])
const CONTAINERS = new Set(['g', 'a', 'switch'])
const NON_RENDERING = new Set([
  'defs',
  'clipPath',
  'mask',
  'linearGradient',
  'radialGradient',
  'pattern',
  'filter',
  'marker',
  'symbol',
  'title',
  'desc',
  'metadata',
])

type Rgb = [number, number, number]

const NAMED: Record<string, Rgb> = {
  white: [255, 255, 255],
  black: [0, 0, 0],
}

function parseColor(v: string): Rgb | undefined {
  const s = v.trim().toLowerCase()
  if (NAMED[s]) return NAMED[s]
  const hex = /^#([0-9a-f]{3,8})$/.exec(s)?.[1]
  if (hex && [3, 4, 6, 8].includes(hex.length)) {
    const full = hex.length <= 4 ? [...hex].map((c) => c + c).join('') : hex
    return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as Rgb
  }
  const fn = /^rgba?\(([^)]+)\)$/.exec(s)?.[1]
  if (fn) {
    const n = fn
      .split(/[\s,/]+/)
      .filter(Boolean)
      .slice(0, 3)
      .map((p) =>
        p.endsWith('%') ? (parseFloat(p) / 100) * 255 : parseFloat(p),
      )
    if (n.length === 3 && n.every(Number.isFinite)) return n as Rgb
  }
  return undefined
}

function luminance([r, g, b]: Rgb): number {
  const lin = (c: number) => {
    const v = c / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

/** CIE L*, 0 (black) to 1 (white). */
export function lightness(rgb: Rgb): number {
  const y = luminance(rgb)
  const f = y > 216 / 24389 ? Math.cbrt(y) : ((24389 / 27) * y + 16) / 116
  return (116 * f - 16) / 100
}

// Perceptual lightness, not linear luminance: white and pale greys read as
// light while a mid blue such as #4e80ed (L* ~0.56) never does.
export const LIGHT_LIGHTNESS = 0.9

export const isLight = (rgb: Rgb) => lightness(rgb) >= LIGHT_LIGHTNESS

function paintProps(el: El): Record<string, string> {
  const out: Record<string, string> = {}
  for (const k of ['fill', 'stroke']) {
    if (el.attrs[k] !== undefined) out[k] = el.attrs[k]
  }
  for (const decl of (el.attrs.style ?? '').split(';')) {
    const [p, ...rest] = decl.split(':')
    const prop = p?.trim()
    if ((prop === 'fill' || prop === 'stroke') && rest.length) {
      out[prop] = rest.join(':').trim()
    }
  }
  return out
}

type Kind = 'ink' | 'light' | 'none'

interface Leaf {
  el: El
  kind: Kind
  byStroke: boolean
  order: number
}

function gradientColours(defs: El[]): Map<string, Rgb> {
  const out = new Map<string, Rgb>()
  const visit = (el: El) => {
    if (el.name === 'linearGradient' || el.name === 'radialGradient') {
      const stops = el.children
        .filter((c) => c.name === 'stop')
        .map((c) =>
          parseColor(c.attrs['stop-color'] ?? paintProps(c).fill ?? ''),
        )
        .filter((c): c is Rgb => c !== undefined)
      if (stops.length > 0 && el.attrs.id) {
        out.set(
          el.attrs.id,
          [0, 1, 2].map(
            (i) => stops.reduce((n, s) => n + s[i], 0) / stops.length,
          ) as Rgb,
        )
      }
    }
    el.children.forEach(visit)
  }
  defs.forEach(visit)
  return out
}

function classify(
  paint: string | undefined,
  gradients: Map<string, Rgb>,
): Kind {
  const v = (paint ?? '#000').trim()
  if (v === 'none' || v === 'transparent') return 'none'
  const ref = /^url\(\s*#([^)\s]+)\s*\)/.exec(v)?.[1]
  if (ref) {
    const avg = gradients.get(ref)
    return avg && isLight(avg) ? 'light' : 'ink'
  }
  const rgb = parseColor(v)
  return rgb && isLight(rgb) ? 'light' : 'ink'
}

function collect(
  el: El,
  inherited: Record<string, string>,
  gradients: Map<string, Rgb>,
  out: Leaf[],
) {
  for (const child of el.children) {
    if (NON_RENDERING.has(child.name)) continue
    const own = { ...inherited, ...paintProps(child) }
    if (CONTAINERS.has(child.name)) {
      collect(child, own, gradients, out)
    } else if (SHAPES.has(child.name)) {
      const fill = classify(own.fill, gradients)
      const stroke =
        own.stroke === undefined ? 'none' : classify(own.stroke, gradients)
      const byStroke = fill === 'none'
      out.push({
        el: child,
        kind: byStroke ? stroke : fill,
        byStroke,
        order: out.length,
      })
    }
  }
}

function stripPaint(attrs: Record<string, string>): Record<string, string> {
  const out = { ...attrs }
  delete out.fill
  delete out.stroke
  delete out.filter
  if (out.style !== undefined) {
    const rest = out.style
      .split(';')
      .filter((d) => d.trim() && !/^\s*(fill|stroke)\s*:/.test(d))
      .join(';')
    if (rest) out.style = rest
    else delete out.style
  }
  return out
}

// A copy of the tree holding only the leaves `paint` accepts, repainted. Group
// attributes (transforms, clip paths, opacity) are kept so geometry lands where
// it did; groups left empty are dropped.
function project(
  el: El,
  leaves: Map<El, Leaf>,
  paint: (l: Leaf) => string | undefined,
): El | undefined {
  const children: El[] = []
  for (const c of el.children) {
    if (NON_RENDERING.has(c.name)) continue
    const leaf = leaves.get(c)
    if (leaf) {
      const colour = paint(leaf)
      if (colour === undefined) continue
      const painted = leaf.byStroke
        ? { fill: 'none', stroke: colour }
        : { fill: colour }
      children.push({
        ...c,
        attrs: { ...stripPaint(c.attrs), ...painted },
      })
    } else if (CONTAINERS.has(c.name)) {
      const sub = project(c, leaves, paint)
      if (sub) children.push(sub)
    }
  }
  if (children.length === 0) return undefined
  return { name: el.name, attrs: stripPaint(el.attrs), children }
}

const REF_RE = /url\(\s*#([^)\s]+)\s*\)|href="#([^"]+)"/g

function referencedIds(markup: string): Set<string> {
  const ids = new Set<string>()
  for (const m of markup.matchAll(REF_RE)) ids.add(m[1] ?? m[2])
  return ids
}

// Referenceable definitions, kept in the mono only when something it still
// draws points at them.
const DEFINITIONS = [
  'mask',
  'clipPath',
  'linearGradient',
  'radialGradient',
  'pattern',
  'filter',
]

function findAll(el: El, name: string): El[] {
  return el.children.flatMap((c) => [
    ...(c.name === name ? [c] : []),
    ...findAll(c, name),
  ])
}

const inner = (el: El | undefined) => el?.children.map(emit).join('') ?? ''

/**
 * Derive the mono SVG from the shipped full SVG. Throws DeriveError when the
 * art has no ink to derive from (all light, or nothing painted).
 */
export function deriveMono(fullSvg: string): string {
  const root = parse(fullSvg)
  const defsEls = findAll(root, 'defs')
  const all: Leaf[] = []
  collect(root, paintProps(root), gradientColours(defsEls), all)
  const leaves = all.filter((l) => l.kind !== 'none')
  if (!leaves.some((l) => l.kind === 'ink')) {
    throw new DeriveError(
      'The full artwork has no dark or coloured shapes to derive a mono from (it is all light or unpainted). Supply a mono SVG.',
    )
  }
  const byEl = new Map(leaves.map((l) => [l.el, l]))

  // Ink runs: maximal stretches of consecutive ink leaves in paint order.
  const runs: Leaf[][] = []
  let prev: Kind | undefined
  for (const l of leaves) {
    if (l.kind === 'ink') {
      if (prev === 'ink') runs[runs.length - 1].push(l)
      else runs.push([l])
    }
    prev = l.kind
  }

  const taken = new Set(
    [...fullSvg.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]),
  )
  let next = 1
  const freshId = () => {
    while (taken.has(`knockout${next}`)) next++
    return `knockout${next++}`
  }

  const body: string[] = []
  const masks: string[] = []
  for (const run of runs) {
    const inRun = new Set(run)
    const ink = inner(
      project(root, byEl, (l) => (inRun.has(l) ? 'currentColor' : undefined)),
    )
    const end = run[run.length - 1].order
    const laterLight = new Set(
      leaves.filter((l) => l.kind === 'light' && l.order > end),
    )
    if (laterLight.size === 0) {
      body.push(ink)
      continue
    }
    const id = freshId()
    const cut = inner(
      project(root, byEl, (l) => (laterLight.has(l) ? '#000' : undefined)),
    )
    masks.push(
      `<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="32" height="32"><rect width="32" height="32" fill="#fff"/>${cut}</mask>`,
    )
    body.push(`<g mask="url(#${id})">${ink}</g>`)
  }

  // Keep the original definitions a surviving shape or mask still needs (clip
  // paths, nested masks), wherever the source put them: exporters often leave
  // a <mask> or <clipPath> inline in the body instead of in <defs>. Follow
  // references transitively, so a kept luminance mask keeps its gradient.
  // Unreferenced gradients and filters only served the colour art.
  const candidates = [
    ...new Set([
      ...defsEls.flatMap((d) => d.children),
      ...DEFINITIONS.flatMap((name) => findAll(root, name)),
    ]),
  ]
  const needed = referencedIds(body.join('') + masks.join(''))
  const keep = new Set(
    candidates.filter((el) => !el.attrs.id && !DEFINITIONS.includes(el.name)),
  )
  for (let grew = true; grew; ) {
    grew = false
    for (const el of candidates) {
      if (keep.has(el) || !el.attrs.id || !needed.has(el.attrs.id)) continue
      keep.add(el)
      for (const ref of referencedIds(emit(el))) needed.add(ref)
      grew = true
    }
  }
  const kept = candidates.filter((el) => keep.has(el)).map(emit)

  const defs =
    kept.length + masks.length > 0
      ? `<defs>${kept.join('')}${masks.join('')}</defs>`
      : ''
  const attrs = { ...root.attrs, fill: 'none' }
  const out = `<svg${attrString(attrs)}>${body.join('')}${defs}</svg>`

  const defined = new Set([...out.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]))
  for (const ref of referencedIds(out)) {
    if (!defined.has(ref)) {
      throw new DeriveError(
        `The derived mono references #${ref}, which the full artwork does not define. Supply a mono SVG.`,
      )
    }
  }
  return out
}
