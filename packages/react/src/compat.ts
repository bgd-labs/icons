import { createElement } from 'react'
import type { ReactNode, SVGProps } from 'react'
import { Icon } from './index'
import type { IconType } from './types'

// Drop `type` from the inherited SVG attributes so it can't shadow Icon's
// `type` prop on spread; Web3Icon picks its target type from chainId/brandKey
// internally.
export interface Web3IconProps extends Omit<SVGProps<SVGSVGElement>, 'type'> {
  symbol?: string
  chainId?: number | string
  walletKey?: string
  brandKey?: string
  mono?: boolean
  loader?: ReactNode
  size?: number | string
}

export function Web3Icon({
  symbol,
  chainId,
  walletKey,
  brandKey,
  mono,
  loader,
  size,
  ...props
}: Web3IconProps) {
  const input = symbol ?? chainId ?? walletKey ?? brandKey
  if (!input) return createElement('span', null, loader ?? null)
  const iconType: IconType | undefined =
    symbol !== undefined
      ? undefined
      : chainId !== undefined
        ? 'chain'
        : brandKey !== undefined
          ? 'brand'
          : walletKey !== undefined
            ? 'brand'
            : undefined

  return createElement(Icon, {
    value: input,
    type: iconType,
    mono,
    fallback: loader,
    size,
    ...props,
  })
}
