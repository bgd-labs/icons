// Maps an arbitrary source SVG onto the repo's 32x32 canvas. No raster
// tracing, no redrawing: the source geometry is wrapped in one transform
// group, so the artwork stays byte-faithful apart from placement.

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

type Attrs = [string, string][]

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

const escapeAttr = (v: string) =>
  v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

// Values are decoded here and re-escaped on output, so a source quoted with
// either quote style round-trips without double-escaping its entities.
function parseAttrs(src: string): Attrs {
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

export function fitToCanvas(svg: string): string {
  return fitWithReport(svg).svg
}

export function fitWithReport(svg: string): Fitted {
  for (const [tag, what] of REJECTED) {
    if (new RegExp(`<${tag}[\\s/>]`, 'i').test(svg)) {
      throw new FitError(
        `Source contains <${tag}> (${what}). Provide a pure vector SVG; this tool never traces or redraws.`,
      )
    }
  }
  const { attrs, inner } = splitRoot(svg)
  const c = readCanvas(attrs)

  const kept = attrs.filter(
    ([n]) => !['viewBox', 'width', 'height', 'x', 'y'].includes(n),
  )
  if (!kept.some(([n]) => n === 'xmlns')) {
    kept.unshift(['xmlns', 'http://www.w3.org/2000/svg'])
  }
  const root = [
    ...kept.map(([n, v]) => `${n}="${escapeAttr(v)}"`),
    `viewBox="0 0 ${CANVAS} ${CANVAS}"`,
    `width="${CANVAS}"`,
    `height="${CANVAS}"`,
  ].join(' ')

  if (c.x === 0 && c.y === 0 && c.w === CANVAS && c.h === CANVAS) {
    return { svg: `<svg ${root}>${inner}</svg>`, rescaled: false }
  }
  const s = Math.min(CANVAS / c.w, CANVAS / c.h)
  const tx = (CANVAS - c.w * s) / 2 - c.x * s
  const ty = (CANVAS - c.h * s) / 2 - c.y * s
  return {
    svg: `<svg ${root}><g transform="translate(${round(tx)} ${round(ty)}) scale(${round(s)})">${inner}</g></svg>`,
    rescaled: true,
  }
}

/**
 * Drop a backing rect that fills the SOURCE canvas. Must run before
 * fitToCanvas: afterwards the rect is no longer 32x32 and the repo's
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
