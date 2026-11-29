import { describe, expect, it } from 'vitest'
import {
  dropSourceCanvasRect,
  fitToCanvas,
  fitWithReport,
  FitError,
} from './fit-svg.ts'

const NS = 'xmlns="http://www.w3.org/2000/svg"'
const dot = '<circle cx="1" cy="1" r="1"/>'

describe('fitToCanvas', () => {
  it('centres a non-square source and preserves its aspect ratio', () => {
    const out = fitToCanvas(`<svg ${NS} viewBox="0 0 64 32">${dot}</svg>`)
    expect(out).toContain('viewBox="0 0 32 32"')
    expect(out).toContain('transform="translate(0 8) scale(0.5)"')
    expect(out).toContain(dot)
  })

  it('centres a tall source horizontally', () => {
    const out = fitToCanvas(`<svg ${NS} viewBox="0 0 16 64">${dot}</svg>`)
    expect(out).toContain('transform="translate(12 0) scale(0.5)"')
  })

  it('undoes a viewBox origin offset', () => {
    const out = fitToCanvas(`<svg ${NS} viewBox="10 20 64 64">${dot}</svg>`)
    expect(out).toContain('transform="translate(-5 -10) scale(0.5)"')
  })

  it('upscales a smaller canvas', () => {
    const out = fitToCanvas(`<svg ${NS} viewBox="0 0 16 16">${dot}</svg>`)
    expect(out).toContain('scale(2)')
  })

  it('leaves an already-32 canvas ungrouped', () => {
    const r = fitWithReport(
      `<svg ${NS} width="24" height="24" viewBox="0 0 32 32">${dot}</svg>`,
    )
    expect(r.rescaled).toBe(false)
    expect(r.svg).not.toContain('<g')
    expect(r.svg).toContain('viewBox="0 0 32 32" width="32" height="32"')
  })

  it('sizes from width/height when there is no viewBox', () => {
    const out = fitToCanvas(`<svg ${NS} width="64px" height="64">${dot}</svg>`)
    expect(out).toContain('scale(0.5)')
  })

  it('adds the svg namespace when the source omits it', () => {
    expect(fitToCanvas(`<svg viewBox="0 0 32 32">${dot}</svg>`)).toContain(
      'xmlns="http://www.w3.org/2000/svg"',
    )
  })

  it.each(['image', 'text', 'script', 'foreignObject'])(
    'rejects <%s>',
    (tag) => {
      expect(() =>
        fitToCanvas(
          `<svg ${NS} viewBox="0 0 32 32"><${tag} x="0"></${tag}></svg>`,
        ),
      ).toThrow(/never traces or redraws/)
    },
  )

  it('explains a source it cannot size', () => {
    expect(() => fitToCanvas(`<svg ${NS} width="50%">${dot}</svg>`)).toThrow(
      FitError,
    )
  })
})

describe('root attribute re-serialisation', () => {
  const rootOf = (svg: string) => /^<svg\b([^>]*)>/.exec(svg)![1]

  it('keeps a single-quoted value containing double quotes well formed', () => {
    const out = fitWithReport(
      `<svg ${NS} viewBox="0 0 32 32" style='font-family:"X"'>${dot}</svg>`,
    ).svg
    expect(rootOf(out)).toContain('style="font-family:&quot;X&quot;"')
  })

  it('cannot smuggle an attribute out of a crafted value', () => {
    const out = fitWithReport(
      `<svg ${NS} viewBox="0 0 32 32" data-x='" onload="alert(1)'>${dot}</svg>`,
    ).svg
    const names = Array.from(
      rootOf(out).matchAll(/([\w:-]+)="[^"]*"/g),
      (m) => m[1],
    )
    expect(names).not.toContain('onload')
    expect(rootOf(out)).toContain('data-x="&quot; onload=&quot;alert(1)"')
  })

  it('does not double-escape entities already in the source', () => {
    const out = fitWithReport(
      `<svg ${NS} viewBox="0 0 32 32" data-x="a &amp; b &lt; &quot;c&quot;">${dot}</svg>`,
    ).svg
    expect(rootOf(out)).toContain('data-x="a &amp; b &lt; &quot;c&quot;"')
  })
})

describe('dropSourceCanvasRect', () => {
  it('removes a backing rect that fills the source canvas', () => {
    const svg = `<svg ${NS} viewBox="0 0 64 64"><rect width="64" height="64" fill="#fff"/>${dot}</svg>`
    expect(dropSourceCanvasRect(svg)).toBe(
      `<svg ${NS} viewBox="0 0 64 64">${dot}</svg>`,
    )
  })

  it('keeps rounded badges and partial rects', () => {
    const svg = `<svg ${NS} viewBox="0 0 64 64"><rect width="64" height="64" rx="8"/><rect width="32" height="64"/></svg>`
    expect(dropSourceCanvasRect(svg)).toBe(svg)
  })
})
