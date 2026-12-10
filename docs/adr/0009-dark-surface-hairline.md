# A hairline, not new art, for dark logos on dark surfaces

## Context

About a quarter of the catalogue disappears on a dark background. In some
icons the whole mark is dark (Robinhood, Worldchain). In others, a dark disc
carries a light mark (Tempo, X Layer, WBTC): the mark stays visible, but the
disc's edge vanishes and the icon loses its shape.

Two fixes were tried in a mockup and rejected:

- **A light variant per icon.** The brands' own light files are drawn at
  different crops, so the icon changed size between themes, and 13 of the 22
  dark marks have no official light version. Every icon would carry a third
  file to keep in step.
- **A white plate behind the icon.** It changes how the logo looks, and bold
  marks read as stickers.

Both alter the art. This repo only ships official art, unchanged.

## Decision

Leave the art alone, and on dark surfaces draw a faint hairline that follows
the logo's own outline.

- `scripts/lib/dark-edge.ts` renders each full SVG at build time and measures
  how much of its silhouette edge falls below a 1.6:1 contrast ratio against
  `#111827`. Over half sets `IconMeta.darkEdge`. Nobody maintains a list, and
  a new icon is classified when it lands.
- Core exports `DARK_SURFACE_FILTER`: four half-pixel `drop-shadow`s at 30%
  white. A CSS filter follows the alpha edge, so it outlines the mark and any
  cut-outs in it without touching the file.
- React takes `surface: 'light' | 'dark'` on `<Icon>` and `IconProvider`. On
  `dark`, the filter goes on the root span of a `darkEdge` icon, so every
  render path, the lazy-load placeholder included, is covered. A caller's own
  `filter` style wins.
- Only `darkEdge` icons get the filter. Drawn on every icon, it put a visible
  rim on logos such as Ethereum and USDC that read fine.
- Mono icons are skipped, since they take `currentColor`.
- The default surface is `light`, which renders as before.

## Consequences

- No icon file changes, and the light theme looks exactly as it did.
- At 16px the half-pixel line mostly blends into the icon's edge pixels, so
  the smallest sizes gain little. A thicker line fixes that, but it looks like
  an outline at 32px and above.
- The flag reflects one resvg rendering. An icon right at the threshold could
  flip with a resvg upgrade, which would show up as a meta diff in the
  generated output.
- The catalogue fallback renders an icon from a newer release without its
  meta, so it gets no hairline.
- Light marks on light surfaces have the mirror-image problem. The same check
  against white, with a dark hairline, would cover them if it is ever needed.
