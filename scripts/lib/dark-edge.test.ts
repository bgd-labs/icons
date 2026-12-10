import { readFileSync } from 'fs'
import { describe, expect, it } from 'vitest'
import { hasDarkEdge } from './dark-edge.ts'

const svg = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${body}</svg>`
const asset = (type: string, id: string) =>
  readFileSync(`assets/${type}/${id}_full.svg`, 'utf8')

describe('hasDarkEdge', () => {
  it('flags a dark mark', () => {
    expect(hasDarkEdge(svg('<path fill="#0b0b0b" d="M4 4h24v24H4z"/>'))).toBe(
      true,
    )
  })

  it('flags a dark disc that carries a light mark', () => {
    expect(
      hasDarkEdge(
        svg(
          '<circle cx="16" cy="16" r="16" fill="#111"/><path fill="#fff" d="M12 10h8v12h-8z"/>',
        ),
      ),
    ).toBe(true)
  })

  it('leaves light and coloured marks alone', () => {
    expect(
      hasDarkEdge(svg('<circle cx="16" cy="16" r="16" fill="#fff"/>')),
    ).toBe(false)
    expect(
      hasDarkEdge(svg('<circle cx="16" cy="16" r="16" fill="#2775ca"/>')),
    ).toBe(false)
  })

  it('agrees with the shipped art', () => {
    expect(hasDarkEdge(asset('chains', 'tempo'))).toBe(true)
    expect(hasDarkEdge(asset('chains', 'robinhood'))).toBe(true)
    expect(hasDarkEdge(asset('chains', 'ethereum'))).toBe(false)
    expect(hasDarkEdge(asset('tokens', 'usdc'))).toBe(false)
  })
})
