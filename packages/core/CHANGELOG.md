# @bgd-labs/icons

## 1.1.0

### Minor Changes

- e29da39: Keep dark logos readable on dark backgrounds. `IconMeta.darkEdge` marks the 74 icons whose outline disappears on a dark surface, and `DARK_SURFACE_FILTER` draws a faint hairline that follows their shape. In React, pass `surface="dark"` to `<Icon>` or `IconProvider`. The art itself is unchanged, and the default `light` surface renders as before.

### Patch Changes

- 3e942b1: Fill the canvas with the Bitlayer and Metal L2 chain icons, which rendered visibly smaller than other icons.

## 1.0.1

### Patch Changes

- c378a4f: Add 79 chain icons for networks dRPC supports, and resolve 25 more testnet and sibling chain ids (Holesky, Hoodi, opBNB, Boba BNB and others) to existing chain icons.
- a8327d1: Add chain icons for Arc, Citrea, Cronos, Etherlink, Flow, Kaia, Katana, Pharos, Robinhood Chain, Ronin, Rootstock, Sei, Stable and Tempo.

## 0.7.0

### Minor Changes

- 2c9a562: Add the `@bgd-labs/icons/cdn` URL helper subpath (`tokenIconUrl`, `chainIconUrl`, `symbolIconUrl`, `brandIconUrl`) for the static, zero-dependency, address-keyed icon CDN at `https://icons.bgdlabs.com/v1/` (serving `.svg`, `_mono.svg`, and 256×256 `.png`, including pre-composed framed Aave tokens and ERC-7528 native sentinels).
- 407291b: Replace the runtime GitHub fallback with a versioned catalogue manifest served from jsDelivr.

  `@bgd-labs/icons` now publishes `catalogue/v1/manifest.json` plus every SVG, and exports `@bgd-labs/icons/catalogue` (`parseCatalogue`) to resolve ids, symbols, numeric chain ids and aliases against a fetched manifest.

  `@bgd-labs/icons-react`: with `<IconProvider enableFallback />`, `<Icon>` loads one manifest per `baseUrl`, resolves the value against it, and fetches the SVG only on a hit. A value the manifest does not know renders the placeholder with no SVG request. On the default URL, SVGs load from the exact release that published the manifest. A failed manifest load retries through one shared, backed-off timer and re-renders waiting icons when it succeeds. The three-folder probe and the 60 second per-component retry timer are gone. Values such as `constructor` or `__proto__` no longer resolve to Object.prototype members.

  **Breaking (0.x):** `IconProvider` no longer accepts `branch`, and `baseUrl` is now the root of a catalogue (default `https://cdn.jsdelivr.net/npm/@bgd-labs/icons@<major>/catalogue/v1`) instead of a GitHub raw URL. Apps with a strict CSP must allow `cdn.jsdelivr.net` in `connect-src`. To freeze fallback content, pin an exact version in `baseUrl`.

### Patch Changes

- b35a477: Add 23 popular token icons (AERO, BUIDL, CELO, COMP, EIGEN, ENA, ETHFI, HYPE, METIS, MON, MORPHO, OKB, ONDO, PAXG, PENDLE, S, SCR, sGHO, SKY, SOL, SPK, sUSDai, sUSDS), 6 chain icons (Berachain, Fraxtal, HyperEVM, Monad, Unichain, World Chain), and eagerly bundle additional popular tokens (cbBTC, EURC, PYUSD, sUSDe, USDe, USDS, weETH, wstETH).
- efcd230: Audit all icon metadata and optimize SVGs across the library: fix incorrect token names/symbols (`mUSD`, `USDm`, `srUSDe`, `PT-eUSDe`, `eUSDe`, `LINK`), add missing chain and token aliases, fix/populate `brandColor` values, remove stale `crossType` flags, upgrade SVGO optimization, and strip redundant clipPaths, occluded white backing discs, duplicate paths, and repeated gradients (-105.3 KB raw SVG size).

## 0.6.3

### Patch Changes

- 86cc0f2: Remove the white backing disc from the WETH, WBTC, renFIL and MetaMask full icons, where it showed as white slivers or a plate around non-round artwork on dark backgrounds.

## 0.6.1

### Patch Changes

- b0731e7: Fix light halo around the MEGA token icon: rebuild the full variant so the perimeter is a single edge (black disc under an inner gray disc) instead of a background disc with a nearly-coincident ring clipped on top.

## 0.6.0

### Minor Changes

- 9e59c81: Add MegaETH (MEGA) token icon as `mega`, avoiding an ID collision with the `megaeth` chain.

## 0.5.0

### Minor Changes

- 8f5771e: Release 0.5.0
