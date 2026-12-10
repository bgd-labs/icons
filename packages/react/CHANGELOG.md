# @bgd-labs/icons-react

## 1.1.0

### Minor Changes

- e29da39: Keep dark logos readable on dark backgrounds. `IconMeta.darkEdge` marks the 74 icons whose outline disappears on a dark surface, and `DARK_SURFACE_FILTER` draws a faint hairline that follows their shape. In React, pass `surface="dark"` to `<Icon>` or `IconProvider`. The art itself is unchanged, and the default `light` surface renders as before.

### Patch Changes

- 3e942b1: Fill the canvas with the Bitlayer and Metal L2 chain icons, which rendered visibly smaller than other icons.
- Updated dependencies [3e942b1]
- Updated dependencies [e29da39]
  - @bgd-labs/icons@1.1.0

## 1.0.1

### Patch Changes

- c378a4f: Add 79 chain icons for networks dRPC supports, and resolve 25 more testnet and sibling chain ids (Holesky, Hoodi, opBNB, Boba BNB and others) to existing chain icons.
- a8327d1: Add chain icons for Arc, Citrea, Cronos, Etherlink, Flow, Kaia, Katana, Pharos, Robinhood Chain, Ronin, Rootstock, Sei, Stable and Tempo.
- Updated dependencies [c378a4f]
- Updated dependencies [a8327d1]
  - @bgd-labs/icons@1.0.1

## 1.0.0

### Major Changes

- 888bffd: Remove the built-in Aave frames. The library no longer ships any frame artwork; `FrameWrapper` takes yours.
  - `FrameWrapper`'s `frame` prop takes the ring artwork as a React node instead of a frame name (`'a'`, `'stk'`, `'wa'`, `'stkwa'`). The artwork gets the frame size as `width`/`height` unless it sets its own. The `mono` prop is gone; colour your artwork directly.
  - `Web3Icon` no longer accepts `assetTag`.
  - `FrameWrapper` now centres the icon exactly. An inline child such as `<Icon>` used to sit on the text baseline, so the page's line height pushed it below centre.

  To keep a frame, pass your own SVG:

  ```tsx
  const ring = (
    <svg viewBox="0 0 32 32" fill="none">
      <circle cx="16" cy="16" r="15" stroke="#9896ff" strokeWidth="2" />
    </svg>
  )

  <FrameWrapper frame={ring}>
    <UsdcIcon />
  </FrameWrapper>
  ```

### Patch Changes

- e3b5245: Require DOMPurify 3.5.1 or later, which fixes GHSA-hrxw-jjj6-2g2j and GHSA-qm7q-q8h9-jg8q.

## 0.7.0

### Minor Changes

- 407291b: Replace the runtime GitHub fallback with a versioned catalogue manifest served from jsDelivr.

  `@bgd-labs/icons` now publishes `catalogue/v1/manifest.json` plus every SVG, and exports `@bgd-labs/icons/catalogue` (`parseCatalogue`) to resolve ids, symbols, numeric chain ids and aliases against a fetched manifest.

  `@bgd-labs/icons-react`: with `<IconProvider enableFallback />`, `<Icon>` loads one manifest per `baseUrl`, resolves the value against it, and fetches the SVG only on a hit. A value the manifest does not know renders the placeholder with no SVG request. On the default URL, SVGs load from the exact release that published the manifest. A failed manifest load retries through one shared, backed-off timer and re-renders waiting icons when it succeeds. The three-folder probe and the 60 second per-component retry timer are gone. Values such as `constructor` or `__proto__` no longer resolve to Object.prototype members.

  **Breaking (0.x):** `IconProvider` no longer accepts `branch`, and `baseUrl` is now the root of a catalogue (default `https://cdn.jsdelivr.net/npm/@bgd-labs/icons@<major>/catalogue/v1`) instead of a GitHub raw URL. Apps with a strict CSP must allow `cdn.jsdelivr.net` in `connect-src`. To freeze fallback content, pin an exact version in `baseUrl`.

### Patch Changes

- b35a477: Add 23 popular token icons (AERO, BUIDL, CELO, COMP, EIGEN, ENA, ETHFI, HYPE, METIS, MON, MORPHO, OKB, ONDO, PAXG, PENDLE, S, SCR, sGHO, SKY, SOL, SPK, sUSDai, sUSDS), 6 chain icons (Berachain, Fraxtal, HyperEVM, Monad, Unichain, World Chain), and eagerly bundle additional popular tokens (cbBTC, EURC, PYUSD, sUSDe, USDe, USDS, weETH, wstETH).
- efcd230: Audit all icon metadata and optimize SVGs across the library: fix incorrect token names/symbols (`mUSD`, `USDm`, `srUSDe`, `PT-eUSDe`, `eUSDe`, `LINK`), add missing chain and token aliases, fix/populate `brandColor` values, remove stale `crossType` flags, upgrade SVGO optimization, and strip redundant clipPaths, occluded white backing discs, duplicate paths, and repeated gradients (-105.3 KB raw SVG size).
- Updated dependencies [b35a477]
- Updated dependencies [2c9a562]
- Updated dependencies [efcd230]
- Updated dependencies [407291b]
  - @bgd-labs/icons@0.7.0

## 0.6.3

### Patch Changes

- 86cc0f2: Remove the white backing disc from the WETH, WBTC, renFIL and MetaMask full icons, where it showed as white slivers or a plate around non-round artwork on dark backgrounds.
- 42807ec: Preserve SVG accessibility attributes and event handlers on default unknown-icon placeholders. Document the Icon wrapper and styling behavior.

  Require DOMPurify 3.4.17 or newer to include the fixes for GHSA-55q2-fjhq-7xh7, GHSA-cg2g-xh64-v4q7, GHSA-mrv2-3pqr-j5jr, GHSA-p98j-92pf-mc4p, GHSA-6688-9rhm-gjv2 and GHSA-c6gr-qvv4-5v3f.

- Updated dependencies [86cc0f2]
  - @bgd-labs/icons@0.6.3

## 0.6.2

### Patch Changes

- d6354ae: Namespace SVG resource ids per mounted instance. Icon SVGs carry static ids (SVGO's per-asset prefix, e.g. `weth_full__clip0_…`), so two mounted copies of the same icon shared clipPath/gradient ids — and since `url(#…)` resolves document-wide to the first match, a copy sitting in a hidden subtree (a closed drawer, a `display:none` panel) hijacked the references of every visible copy and blanked it. Generated components that define ids now derive a per-instance prefix from `useId()` (SSR-stable, sanitized to CSS-url-safe characters) and bake it into ids and every `url(#)`/`href` reference; id-free icons are emitted unchanged, with no `useId` call. The GitHub network fallback applies the same prefixing at conversion time, and only shares its cached converted content across mounts for id-free SVGs.

## 0.6.1

### Patch Changes

- b0731e7: Fix light halo around the MEGA token icon: rebuild the full variant so the perimeter is a single edge (black disc under an inner gray disc) instead of a background disc with a nearly-coincident ring clipped on top.
- Updated dependencies [b0731e7]
  - @bgd-labs/icons@0.6.1

## 0.6.0

### Minor Changes

- 9e59c81: Add MegaETH (MEGA) token icon as `mega`, avoiding an ID collision with the `megaeth` chain.

### Patch Changes

- Updated dependencies [9e59c81]
  - @bgd-labs/icons@0.6.0

## 0.5.0

### Minor Changes

- 8f5771e: Release 0.5.0

### Patch Changes

- Updated dependencies [8f5771e]
  - @bgd-labs/icons@0.5.0
