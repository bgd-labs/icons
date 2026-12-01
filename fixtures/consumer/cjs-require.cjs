// CJS consumer smoke check: the `require` condition of every subpath must
// resolve under real node CJS resolution. Jest setups and older toolchains
// still take this path.
'use strict'
const assert = require('node:assert/strict')

const { getMeta, listIcons } = require('@bgd-labs/icons')
const { resolve } = require('@bgd-labs/icons/resolve')
const { parseCatalogue } = require('@bgd-labs/icons/catalogue')
const { tokenIconUrl, chainIconUrl } = require('@bgd-labs/icons/cdn')
const { getTokenSvg } = require('@bgd-labs/icons/svg')
const { ethFull } = require('@bgd-labs/icons/svg/tokens')

const { Icon, IconProvider } = require('@bgd-labs/icons-react')
const { EthIcon } = require('@bgd-labs/icons-react/tokens')
const { EthereumIcon } = require('@bgd-labs/icons-react/chains')
const { MetamaskIcon } = require('@bgd-labs/icons-react/brands')
const { FrameWrapper } = require('@bgd-labs/icons-react/frames')
const { Web3Icon } = require('@bgd-labs/icons-react/compat')

assert.equal(getMeta('eth')?.name, 'Ether')
assert.deepEqual(resolve(1), { id: 'ethereum', type: 'chain' })
assert.equal(parseCatalogue({ format: 99 }), null)
assert.equal(
  tokenIconUrl(1, '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48'),
  'https://icons.bgdlabs.com/v1/tokens/1/0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48.svg',
)
assert.equal(
  chainIconUrl(1, { format: 'png' }),
  'https://icons.bgdlabs.com/v1/chains/1.png',
)
assert.ok(getTokenSvg('eth')?.startsWith('<svg'))
assert.ok(ethFull.startsWith('<svg'))
assert.ok(listIcons().length > 0)

for (const [name, c] of Object.entries({
  Icon,
  IconProvider,
  EthIcon,
  EthereumIcon,
  MetamaskIcon,
  FrameWrapper,
  Web3Icon,
})) {
  assert.ok(
    typeof c === 'function' || typeof c === 'object',
    `${name} is not a component`,
  )
}

console.log('cjs-require: ok')
