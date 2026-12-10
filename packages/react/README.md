# @bgd-labs/icons-react

Tree-shakeable React icon components for web3 assets. Built on top of `@bgd-labs/icons`.

## Install

```bash
npm i @bgd-labs/icons-react
```

Peer dependency: `react ^18 || ^19`

## Icon Component

The main `<Icon>` component resolves an alias and renders the matching icon. Frequently used icons are bundled eagerly; others are lazy-loaded via `React.lazy` with a smooth fade-in.

```tsx
import { Icon } from '@bgd-labs/icons-react'

<Icon value="eth" />
<Icon value="eth" mono />
<Icon value="eth" size={48} />
<Icon value="wbnb" />            {/* resolves alias -> bnb */}
<Icon value={1} />               {/* chain ID -> ethereum */}
<Icon value="metamask" type="brand" /> {/* constrain lookup to one namespace */}
```

### Props

| Prop       | Type                            | Default     | Description                                  |
| ---------- | ------------------------------- | ----------- | -------------------------------------------- |
| `value`    | `string \| number`              | required    | Token symbol, chain name, chain ID, or alias |
| `type`     | `'token' \| 'chain' \| 'brand'` | auto        | Explicitly disambiguate overlapping ids      |
| `mono`     | `boolean`                       | `false`     | Render the mono (currentColor) variant       |
| `size`     | `number \| string`              | `32`        | Width and height                             |
| `fallback` | `ReactNode`                     | placeholder | Rendered while loading or when unknown       |
| `surface`  | `'light' \| 'dark'`             | provider    | Background the icon sits on (see below)      |

`<Icon>` always renders a `<span>` wrapper. `className` and `style` apply to
that wrapper; use `size` to set the glyph's width and height. Other standard
SVG props, including event handlers and accessibility attributes, apply to
the glyph SVG or the default unknown-icon placeholder. A custom `fallback`
renders as supplied, so provide its own handlers and accessibility props.

`ref` is rejected at the type level because the inner SVG can be replaced
by a placeholder or custom fallback. The
[direct-import components](#direct-imports) render a single `<svg>` root,
accept styling directly on that SVG, and forward refs.

### Dark backgrounds

Some logos are dark, or sit on a dark disc, so their outline disappears on a
dark background. With `surface="dark"`, those icons (the ones whose
`IconMeta.darkEdge` is set) get a half-pixel hairline at 30% white that
follows their own shape. The art is not changed, other icons render as
before, and mono icons are left alone because they take `currentColor`. A
`filter` in your own `style` wins. Set it once for the whole app on
`IconProvider`:

```tsx
<IconProvider surface={theme === 'dark' ? 'dark' : 'light'}>
  <App />
</IconProvider>
```

The direct-import components draw the art only. For those, apply
`DARK_SURFACE_FILTER` from `@bgd-labs/icons` as the CSS `filter` when
`getMeta(id)?.darkEdge` is set.

## IconProvider

Without a provider, an unresolved `<Icon>` renders the placeholder (or your
`fallback`) and never makes a network request. Mount the provider when you
want the runtime catalogue fallback or an app-wide `surface`.

```tsx
import { IconProvider } from '@bgd-labs/icons-react'
;<IconProvider enableFallback>
  <App />
</IconProvider>
```

| Prop             | Type                | Default                                                             | Description                                       |
| ---------------- | ------------------- | ------------------------------------------------------------------- | ------------------------------------------------- |
| `enableFallback` | `boolean`           | `false`                                                             | Resolve unknown values through the catalogue      |
| `baseUrl`        | `string`            | `https://cdn.jsdelivr.net/npm/@bgd-labs/icons@<major>/catalogue/v1` | Root of a catalogue (`manifest.json` + `*/*.svg`) |
| `surface`        | `'light' \| 'dark'` | `'light'`                                                           | Default `surface` for every `<Icon>`              |

When `enableFallback` is on and a value is not in your installed package,
the provider loads `${baseUrl}/manifest.json` once, resolves the value
against it (ids, symbols, numeric chain ids and aliases, same rules as the
bundled resolver), and fetches that one SVG. A value the manifest does not
know renders the placeholder with no SVG request. Fetched SVGs are
sanitized before rendering. On the default `baseUrl`, SVGs are read from the
exact release that published the manifest, so the art always matches it and
is cached as immutable.

If the manifest cannot be loaded, the placeholder stays up and one shared
retry runs after 30 seconds, backing off to at most every 10 minutes while
any fallback is mounted. When a retry succeeds, every waiting icon renders
in place.

The default `baseUrl` follows the latest release inside your installed major
version, so new symbols and assets appear without an app release. The
manifest is revalidated on each page load, so a release reaches returning
visitors within jsDelivr's edge cache time (12 hours at the time of
writing). To freeze it, pin an exact version:
`baseUrl="https://cdn.jsdelivr.net/npm/@bgd-labs/icons@0.6.3/catalogue/v1"`.

> **Breaking (0.x):** `IconProvider` no longer takes `branch`, and `baseUrl`
> now points at a catalogue root rather than a GitHub raw URL.

### Why jsDelivr?

The catalogue ships inside the `@bgd-labs/icons` npm package, and jsDelivr
serves every published version at its own URL. That is what makes the
default track your major version, keeps the manifest and SVGs from the
same release, and lets you pin an exact version. The address CDN at
`icons.bgdlabs.com` holds only the latest deploy, in a different layout,
so it cannot do that. To avoid the third-party origin, copy
`node_modules/@bgd-labs/icons/catalogue/v1` to your own host and point
`baseUrl` at it. See [ADR-0007](https://github.com/bgd-labs/icons/blob/main/docs/adr/0007-catalogue-manifest-fallback.md).

### Why opt-in?

The fallback fetches from `cdn.jsdelivr.net` at runtime. That is a runtime
dependency that is not visible at install time, it reveals viewed-asset
metadata to the CDN, and a strict CSP must allow the origin. Apps that want
those tradeoffs must say so explicitly. Apps that don't get a deterministic
bundle by default.

## Direct Imports

Import individual icon components for maximum tree-shaking.

```tsx
import { EthIcon } from '@bgd-labs/icons-react/tokens'
import { EthereumIcon } from '@bgd-labs/icons-react/chains'
import { MetamaskIcon } from '@bgd-labs/icons-react/brands'
;<EthIcon mono size={24} />
```

The per-icon components accept the same `mono` / `size` props as `<Icon>`
and forward refs to their `<svg>` root.

## Choosing `<Icon>` vs Direct Imports

| You know the icon… | Use                           | What ships                                                                  |
| ------------------ | ----------------------------- | --------------------------------------------------------------------------- |
| at build time      | `<EthIcon />` (direct import) | Only that icon's SVG — production builds tree-shake the rest of the barrel  |
| only at runtime    | `<Icon value={...} />`        | The resolver + popular icons eagerly; everything else lazy, per-icon chunks |

Rules of thumb:

- **Static UI** (a header logo, a fixed "supported networks" row): direct
  imports. Smallest output, SSR-/RSC-friendly, ref-forwarding.
- **Dynamic values** (user balances, API-driven token lists): `<Icon>`. A
  handful of popular icons render instantly from the eager bundle; the long
  tail lazy-loads its own small chunk and fades in over a placeholder.
- Importing one icon does **not** pull in its neighbors — single-icon
  imports are guarded by a CI fixture that fails if a second icon's path
  data leaks into the bundle. (One nuance: an icon's combined component
  imports both its `full` and `mono` art; if you only ever render one
  variant of a build-time-known icon, that's still two small SVGs.)

## SSR, Next.js, and React Server Components

All entry points render under `react-dom/server` without a DOM. What differs
is the client boundary:

- **`@bgd-labs/icons-react` and `/compat`** are client components — the
  published files carry `"use client"`, so in the Next.js App Router you can
  use `<Icon>` / `<Web3Icon>` directly inside Server Components without
  writing a wrapper. Eager icons SSR their full SVG markup; lazy icons SSR
  the colored placeholder and swap in the real icon after hydration (no
  layout shift — the placeholder is the layout anchor).
- **`/tokens`, `/chains`, `/brands`, and `/frames`** are directive-free pure
  components: rendered inside a Server Component they emit static SVG with
  **zero client JavaScript and zero hydration cost**. Prefer them for
  SEO-critical or above-the-fold icons.
- **`@bgd-labs/icons` (core)** is plain data — `getTokenSvg()` / `getMeta()`
  work anywhere (Node, edge runtimes, workers) and are handy in Route
  Handlers or `next/og` image generation.

For custom SSR servers: `renderToString`/`renderToPipeableStream` need no
special setup. The lazy fade-in styles are injected client-side in an
insertion effect, so server markup is deterministic across renders.

## Production checklist

- Leave the catalogue fallback **off** (the default) unless you accept a
  runtime `cdn.jsdelivr.net` dependency (allow it in `connect-src`). To
  freeze its content, pin `baseUrl` to an exact version (see
  [IconProvider](#iconprovider)).
- Icons known at build time → [direct imports](#direct-imports).
- `mono` icons inherit `currentColor` — set `color` on a parent (or the
  icon itself) rather than `fill`.
- Adding icons to the library? See
  [CONTRIBUTING](https://github.com/bgd-labs/icons/blob/main/CONTRIBUTING.md#adding-an-icon)
  — every asset is a `full`/`mono`/metadata triplet validated by `pnpm validate`.

## Frames

Draw your own ring artwork around an icon, e.g. to mark a wrapped or staked
token. The icon is scaled into the centre 26/32 of the frame, and the artwork
is drawn on top at the full frame size. The library ships no frames.

```tsx
import { FrameWrapper } from '@bgd-labs/icons-react/frames'
import { Icon } from '@bgd-labs/icons-react'

const ring = (
  <svg viewBox="0 0 32 32" fill="none">
    <circle cx="16" cy="16" r="15" stroke="#9896ff" strokeWidth="2" />
  </svg>
)

;<FrameWrapper frame={ring} size={48}>
  <Icon value="eth" />
</FrameWrapper>
```

| Prop       | Type               | Description                                                                                             |
| ---------- | ------------------ | ------------------------------------------------------------------------------------------------------- |
| `frame`    | `ReactNode`        | The ring artwork. It gets the frame size as `width`/`height` unless it sets `width`, `height` or `size` |
| `size`     | `number \| string` | Frame width and height (default `32`)                                                                   |
| `children` | `ReactNode`        | The icon. It gets the slot size unless it sets its own `size`                                           |

## v1 Compatibility

The `Web3Icon` component provides a migration path from `@bgd-labs/react-web3-icons`.

```tsx
import { Web3Icon } from '@bgd-labs/icons-react/compat'

<Web3Icon symbol="ETH" />
<Web3Icon chainId={1} />
<Web3Icon symbol="ETH" mono />
```

### Props

| Prop        | Type               | Description                                                  |
| ----------- | ------------------ | ------------------------------------------------------------ |
| `symbol`    | `string`           | Token ticker (`"ETH"`)                                       |
| `chainId`   | `number \| string` | Numeric chain id — resolves in the chain namespace           |
| `walletKey` | `string`           | Wallet brand key — resolves in the brand namespace           |
| `brandKey`  | `string`           | Brand key — resolves in the brand namespace                  |
| `mono`      | `boolean`          | Render the mono (currentColor) variant                       |
| `loader`    | `ReactNode`        | Rendered while loading, when unknown, or when no prop is set |
| `size`      | `number \| string` | Width and height                                             |

Plus all standard `SVGProps<SVGSVGElement>` except `type`. Exactly one of
`symbol` / `chainId` / `walletKey` / `brandKey` picks the icon (first one
set wins); with none, `Web3Icon` renders `loader`.

## Import Paths

| Path                           | Exports                                                       |
| ------------------------------ | ------------------------------------------------------------- |
| `@bgd-labs/icons-react`        | `Icon`, `IconProvider`, `IconProps`, `IconContextValue` types |
| `@bgd-labs/icons-react/tokens` | Individual token components                                   |
| `@bgd-labs/icons-react/chains` | Individual chain components                                   |
| `@bgd-labs/icons-react/brands` | Individual brand components                                   |
| `@bgd-labs/icons-react/frames` | `FrameWrapper`                                                |
| `@bgd-labs/icons-react/compat` | `Web3Icon`                                                    |

## License

[MIT](./LICENSE)
