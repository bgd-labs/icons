// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { FrameWrapper } from '../frames'

const Ring = (props: { width?: number | string; height?: number | string }) => (
  <svg data-testid="ring" viewBox="0 0 32 32" {...props}>
    <circle cx="16" cy="16" r="15" fill="none" stroke="#000" />
  </svg>
)

const Probe = ({ size }: { size?: number | string }) => (
  <span data-testid="base" data-size={String(size)} />
)

const baseSize = (container: HTMLElement) =>
  container.querySelector('[data-testid="base"]')?.getAttribute('data-size')

describe('FrameWrapper', () => {
  afterEach(cleanup)

  it('draws the caller’s frame over the base icon', () => {
    const { container } = render(
      <FrameWrapper frame={<Ring />}>
        <Probe />
      </FrameWrapper>,
    )
    const ring = container.querySelector('[data-testid="ring"]')
    const base = container.querySelector('[data-testid="base"]')
    expect(ring).not.toBeNull()
    expect(base).not.toBeNull()
    // The frame is the later layer, so it paints over the icon.
    expect(
      base!.compareDocumentPosition(ring!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it('sizes the frame to the wrapper unless it sets its own size', () => {
    const { container, rerender } = render(
      <FrameWrapper frame={<Ring />} size={48}>
        <Probe />
      </FrameWrapper>,
    )
    const ring = () => container.querySelector('[data-testid="ring"]')!
    expect(ring().getAttribute('width')).toBe('48')
    expect(ring().getAttribute('height')).toBe('48')

    rerender(
      <FrameWrapper frame={<Ring width={40} />} size={48}>
        <Probe />
      </FrameWrapper>,
    )
    expect(ring().getAttribute('width')).toBe('40')
    expect(ring().getAttribute('height')).toBeNull()
  })

  it('fills the slot with a whole-pixel size for a numeric frame size', () => {
    const { container } = render(
      <FrameWrapper frame={<Ring />} size={32}>
        <Probe />
      </FrameWrapper>,
    )
    // Math.floor(32 * 0.8125) = 26
    expect(baseSize(container)).toBe('26')
  })

  it('floors a fractional slot size to a whole pixel (Safari sub-pixel clip)', () => {
    const { container } = render(
      <FrameWrapper frame={<Ring />} size={56}>
        <Probe />
      </FrameWrapper>,
    )
    // 56 * 0.8125 = 45.5 -> Math.floor -> 45. A fractional inner size makes
    // Safari sub-pixel-clip a sliver off one edge, so the floor is load-bearing
    // (and every other tested size happens to be integral before flooring).
    expect(baseSize(container)).toBe('45')
  })

  it('uses percentages for a string frame size', () => {
    const { container } = render(
      <FrameWrapper frame={<Ring />} size="3rem">
        <Probe />
      </FrameWrapper>,
    )
    expect(baseSize(container)).toBe('100%')
    expect(
      container.querySelector('[data-testid="ring"]')?.getAttribute('width'),
    ).toBe('100%')
  })

  it('respects an explicit size set on the child', () => {
    const { container } = render(
      <FrameWrapper frame={<Ring />}>
        <Probe size={24} />
      </FrameWrapper>,
    )
    expect(baseSize(container)).toBe('24')
  })

  it('centres the icon with flex layers, off the text baseline', () => {
    const { container } = render(
      <FrameWrapper frame={<Ring />}>
        <Probe />
      </FrameWrapper>,
    )
    const slot = container.querySelector('[data-testid="base"]')!
      .parentElement as HTMLElement
    expect(slot.style.display).toBe('flex')
    expect(slot.style.alignItems).toBe('center')
    expect((slot.parentElement as HTMLElement).style.display).toBe('flex')
  })
})
