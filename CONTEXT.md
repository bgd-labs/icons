# Domain language

Use these words in code, docs and API names. The type tests pin the public ones.

- **Alias**: any string or number that resolves to an icon. Three kinds: **semantic** (authored in the asset's `aliases`: wrappers like `wbnb`, renames like `matic`), **mechanical** (derived: the input lowercased with every non-`[a-z0-9]` stripped, so `G-UNI` finds `guni`), and **numeric chain id** (derived from each chain's `chainId`). Authors write only semantic aliases. Avoid "symbol" or "key" for this.
- **Id**: the lowercase alphanumeric identifier of one icon within its type. Derived from `symbol` for tokens, a hand-chosen slug for chains and brands (`"BNB Smart Chain"` is `bnb`). Avoid "slug" or "name".
- **Type**: `token`, `chain` or `brand`, spelled `type` everywhere. Ids are unique within a type and may repeat across types (`celo`). **brand** is the catch-all for icons that are neither, mainly custom pool and product icons. Avoid "kind", "category", "iconType".
- **Identity**: the resolved `{ type, id }`. Every lookup map is keyed by `"{type}:{id}"`. A **candidate identity** is what `resolveOrCandidate` returns on a miss, normalised the same way, so placeholder code never re-implements normalisation.
- **Symbol**: a token's ticker as the issuer writes it (`PT-eUSDe`). Tokens only. No house style for separators.
- **Name**: the human-readable label on every icon (`"Pax Dollar"`, `"MetaMask"`).
- **Value**: the `<Icon>` prop that carries an alias.
- **Full / Mono**: the two colourings. Mono is `currentColor`, often simplified from the full art. `'full' | 'mono'` in core APIs, the boolean `mono` prop in React.
- **Surface**: the background an icon sits on, `'light' | 'dark'`. Only `dark` changes rendering. Avoid "theme" or "mode" for this.
- **Dark edge**: an icon whose outline disappears on a dark surface, measured at build time into `IconMeta.darkEdge`. On a dark surface it gets the hairline (`DARK_SURFACE_FILTER`); the art is never changed for it.
- **Frame**: ring artwork the consumer passes to `FrameWrapper`, drawn around a base icon scaled into the centre slot (26/32). The library ships no frames.
- **Catalogue**: the versioned `manifest.json` plus SVGs that the opt-in network fallback reads.

Decisions and their reasons: `docs/adr/`.
