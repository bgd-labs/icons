// Type-level guards for the public prop vocabulary. These run under
// `pnpm typecheck` (tsc includes __tests__): an @ts-expect-error that stops
// erroring fails the build, so a reintroduced legacy prop cannot ship.
import { describe, expect, it } from 'vitest'
import type { IconMeta } from '@bgd-labs/icons'
import { Icon } from '../index'
import { FrameWrapper } from '../frames'
import { EthIcon } from '../generated/tokens/eth'

describe('public prop vocabulary', () => {
  it('selects colouring with `mono`, never `variant`', () => {
    const els = [
      <Icon value="eth" mono />,
      <EthIcon mono />,
      // @ts-expect-error — `variant` is not a React prop; use `mono`
      <Icon value="eth" variant="mono" />,
      // @ts-expect-error — `variant` is not a React prop; use `mono`
      <EthIcon variant="mono" />,
      // @ts-expect-error — FrameWrapper has no colouring prop: the caller
      // colours its own frame artwork
      <FrameWrapper frame={<svg />} variant="mono" />,
    ]
    expect(els).toHaveLength(5)
  })

  it('takes the alias as `value` and the namespace as `type`', () => {
    const els = [
      <Icon value="celo" type="chain" />,
      // @ts-expect-error — the alias prop is `value`; `symbol` is a meta field
      <Icon symbol="eth" />,
      // @ts-expect-error — the namespace prop is `type`
      <Icon value="celo" iconType="chain" />,
    ]
    expect(els).toHaveLength(3)
  })

  it('names the token ticker `symbol` on IconMeta', () => {
    const meta = { id: 'eth', name: 'Ether', type: 'token' } as IconMeta
    // @ts-expect-error — `displaySymbol` was renamed to `symbol`
    expect(meta.displaySymbol).toBeUndefined()
  })
})
