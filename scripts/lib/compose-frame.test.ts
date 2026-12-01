import { describe, expect, it } from 'vitest'
import { Resvg } from '@resvg/resvg-js'
import { composeFramedSvg } from './compose-frame'

describe('composeFramedSvg', () => {
  const iconSvg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32" fill="none">' +
    '<defs><linearGradient id="g0"><stop offset="0" stop-color="#3e73c2"/></linearGradient></defs>' +
    '<circle cx="16" cy="16" r="16" fill="url(#g0)"/>' +
    '</svg>'

  const frameSvg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32" fill="none">' +
    '<defs><linearGradient id="g0"><stop offset="0" stop-color="#9896ff"/></linearGradient></defs>' +
    '<circle cx="16" cy="16" r="15" stroke="url(#g0)" stroke-width="2"/>' +
    '</svg>'

  it('scales the token into the centered 26x26 slot and namespaces colliding defs IDs', () => {
    const composed = composeFramedSvg(iconSvg, frameSvg, 'usdc_a')
    expect(composed).toContain('viewBox="0 0 32 32"')
    expect(composed).toContain('transform="translate(3 3) scale(0.8125)"')
    expect(composed).toContain('id="usdc_a_i_g0"')
    expect(composed).toContain('fill="url(#usdc_a_i_g0)"')
    expect(composed).toContain('id="usdc_a_f_g0"')
    expect(composed).toContain('stroke="url(#usdc_a_f_g0)"')
  })

  it('rasterizes cleanly to a 256x256 PNG via resvg', () => {
    const composed = composeFramedSvg(iconSvg, frameSvg, 'render')
    const png = new Resvg(composed, {
      fitTo: { mode: 'width', value: 256 },
    })
      .render()
      .asPng()
    // PNG magic bytes: 89 50 4E 47
    expect(png[0]).toBe(0x89)
    expect(png[1]).toBe(0x50)
    expect(png[2]).toBe(0x4e)
    expect(png[3]).toBe(0x47)
    expect(png.byteLength).toBeGreaterThan(200)
  })
})
