import { Resvg } from '@resvg/resvg-js'
import { describe, expect, it } from 'vitest'
import type { MetaCatalogue } from './catalogue.ts'
import { buildIcon } from './icon-build.ts'
import { parseDraft } from './icon-draft.ts'
import { deriveMono, DeriveError } from './mono-derive.ts'
import { checkMonoSeparation } from './mono-gate.ts'

const NS = 'xmlns="http://www.w3.org/2000/svg"'
const svg = (body: string) => `<svg ${NS} viewBox="0 0 32 32">${body}</svg>`
const DISC = '<circle cx="16" cy="16" r="16" fill="#2255dd"/>'
const TRIANGLE = '<path fill="#fff" d="M16 7 25 23H7z"/>'

function alphaAt(markup: string, x: number, y: number): number {
  const r = new Resvg(markup.replace(/currentColor/g, '#000'), {
    fitTo: { mode: 'width', value: 320 },
  }).render()
  return r.pixels[(y * 10 * r.width + x * 10) * 4 + 3]
}

const catalogue: MetaCatalogue = { tokens: [], chains: [], brands: [] }
function build(full: string, mono?: string) {
  const d = parseDraft({
    type: 'token',
    name: 'Blob',
    symbol: 'BLB',
    full: 'f.svg',
    sources: [{ url: 'https://example.com' }],
  })
  if (!d.ok) throw new Error(d.errors.join())
  return buildIcon({
    draft: d.value,
    fullSource: full,
    monoSource: mono,
    catalogue,
    update: false,
    committed: false,
  })
}

describe('deriveMono', () => {
  it('knocks a white glyph out of a coloured disc', () => {
    const mono = deriveMono(svg(DISC + TRIANGLE))
    expect(alphaAt(mono, 3, 16)).toBe(255)
    expect(alphaAt(mono, 16, 18)).toBe(0)
  })

  it('respects paint order: ink painted after a knockout survives', () => {
    const dot = '<circle cx="16" cy="18" r="2" fill="#2255dd"/>'
    const mono = deriveMono(svg(DISC + TRIANGLE + dot))
    expect(alphaAt(mono, 16, 18)).toBe(255)
    expect(alphaAt(mono, 16, 14)).toBe(0)
  })

  it('drops a white backing disc instead of inking it', () => {
    const backed = svg(
      '<circle cx="16" cy="16" r="16" fill="#fff"/><path fill="#2255dd" d="M8 8h16v16H8z"/>',
    )
    const mono = deriveMono(backed)
    expect(alphaAt(mono, 2, 16)).toBe(0)
    expect(alphaAt(mono, 16, 16)).toBe(255)
  })

  it('refuses art that is all light', () => {
    expect(() =>
      deriveMono(svg('<circle cx="16" cy="16" r="8" fill="#fff"/>')),
    ).toThrow(DeriveError)
  })

  it('keeps ids bare so SVGO can prefix them', () => {
    expect(deriveMono(svg(DISC + TRIANGLE))).toMatch(/<mask id="knockout1"/)
  })
})

describe('deriveMono defs', () => {
  it('keeps a clip path defined inside a transformed group', () => {
    const clipped = svg(
      '<g transform="scale(1)"><g clip-path="url(#c)"><path fill="#2255dd" d="M0 0h32v32H0z"/></g><defs><clipPath id="c"><circle cx="16" cy="16" r="10"/></clipPath></defs></g>',
    )
    const mono = deriveMono(clipped)
    expect(mono).toContain('<clipPath id="c">')
    expect(alphaAt(mono, 1, 1)).toBe(0)
    expect(alphaAt(mono, 16, 16)).toBe(255)
  })

  it('keeps a mask drawn inline in the body, and the gradient it uses', () => {
    const masked = svg(
      '<mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="32" height="32"><rect width="16" height="32" fill="url(#g)"/></mask><linearGradient id="g"><stop stop-color="#fff"/></linearGradient><g mask="url(#m)"><path fill="#2255dd" d="M0 0h32v32H0z"/></g>',
    )
    const mono = deriveMono(masked)
    expect(mono).toContain('<mask id="m"')
    expect(mono).toContain('<linearGradient id="g"')
    expect(alphaAt(mono, 8, 16)).toBe(255)
    expect(alphaAt(mono, 24, 16)).toBe(0)
  })

  it('fails rather than emit a dangling reference', () => {
    const dangling = svg(
      '<g clip-path="url(#gone)"><path fill="#2255dd" d="M0 0h32v32H0z"/></g>',
    )
    expect(() => deriveMono(dangling)).toThrow(/does not define/)
  })
})

describe('buildIcon with a light glyph', () => {
  it('derives a mono whose glyph stays a knockout and passes every id rule', () => {
    const r = build(svg(DISC + TRIANGLE))
    if (!r.ok) throw new Error(r.errors.join())
    expect(r.built.monoSvg).toMatch(/<mask id="blb_mono__[a-zA-Z0-9_-]+"/)
    expect(r.built.monoSvg).toMatch(/mask="url\(#blb_mono__[a-zA-Z0-9_-]+\)"/)
    expect(alphaAt(r.built.monoSvg, 16, 18)).toBe(0)
    expect(alphaAt(r.built.monoSvg, 3, 16)).toBe(255)
    expect(r.built.fixes.join()).toMatch(/derived the mono/)
  })

  it('rejects a supplied mono that fills the triangle like the disc', () => {
    const blob = svg(
      '<circle cx="16" cy="16" r="16"/><path d="M16 7 25 23H7z"/>',
    )
    const r = build(svg(DISC + TRIANGLE), blob)
    expect(r.ok).toBe(false)
    expect(r.ok ? '' : r.errors.join()).toMatch(/flattens the artwork/)
  })

  it('accepts the inverse polarity, as link_mono does', () => {
    const inverse = svg('<path d="M16 7 25 23H7z"/>')
    expect(build(svg(DISC + TRIANGLE), inverse).ok).toBe(true)
  })
})

describe('checkMonoSeparation', () => {
  it('skips art with no light region to compare', () => {
    expect(checkMonoSeparation(svg(DISC), svg(DISC))).toBeUndefined()
  })
})
