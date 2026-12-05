import { describe, expect, it } from 'vitest'
import { dominantColor } from './dominant-color.ts'

const navy =
  '<svg viewBox="0 0 32 32"><rect width="32" height="32" fill="white"/><path fill="#1A0C6D" d="M0 0h8v8z"/></svg>'

describe('dominantColor', () => {
  it('gates out near-black colours for placeholders', () => {
    expect(dominantColor(navy)).toBeUndefined()
  })

  it('keeps a dark brand colour when the gate is off', () => {
    expect(dominantColor(navy, { luminanceGate: false })).toBe('#1a0c6d')
  })

  it('still skips white, black and greys with the gate off', () => {
    const mono =
      '<svg><path fill="#fff" d="M0 0"/><path fill="#000" d="M0 0"/></svg>'
    expect(dominantColor(mono, { luminanceGate: false })).toBeUndefined()
  })
})
