// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { render, waitFor } from '@testing-library/react'
import { Web3Icon } from '../compat'

describe('Web3Icon', () => {
  it('renders an SVG for a known symbol', () => {
    const { container } = render(<Web3Icon symbol="ETH" />)
    const svg = container.querySelector('svg')
    expect(svg).not.toBeNull()
  })

  it('renders loader when no input is provided', () => {
    const { container } = render(
      <Web3Icon loader={<span data-testid="loader">Loading</span>} />,
    )
    const span = container.querySelector('[data-testid="loader"]')
    expect(span).not.toBeNull()
  })

  it('treats chainId as a chain lookup', async () => {
    const { container } = render(<Web3Icon chainId={1} />)
    await waitFor(() => expect(container.querySelector('svg')).not.toBeNull())
    // getAttribute, not an [aria-label="Ethereum"] selector: jsdom matches
    // attribute selectors case-INSENSITIVELY, so a selector would also pass if
    // the label regressed from the name "Ethereum" to the id "ethereum".
    expect(container.querySelector('svg')?.getAttribute('aria-label')).toBe(
      'Ethereum',
    )
  })

  it('passes the size to the icon', () => {
    const { container } = render(<Web3Icon symbol="ETH" size={48} />)
    const base = container.querySelector('svg[aria-label="Ether"]')
    expect(base?.getAttribute('width')).toBe('48')
  })
})
