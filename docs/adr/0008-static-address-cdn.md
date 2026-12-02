# Static address-keyed icon CDN on Cloudflare

## Context

Bundling `@bgd-labs/icons` / `@bgd-labs/icons-react` in JavaScript works well for
apps that want zero runtime network calls, but two consumer needs pull in the
opposite direction:

1. **Supply-chain isolation.** High-security DeFi frontends prefer not to add a
   third-party JavaScript dependency just to render token logos. Loading an
   image via `<img src="…">` cannot execute JavaScript in the host page.
2. **Anti-spoofing by address.** Any contract can declare `symbol() == "USDC"`.
   Keying lookups by `(chainId, address)` ensures an unknown contract gets a
   `404` / placeholder instead of an authentic token logo.

## Decision

Publish a purely static, address-keyed CDN tree under `https://icons.bgdlabs.com/v1/`
deployed alongside the showcase on **Cloudflare Workers Static Assets** (configured
in `apps/showcase/wrangler.jsonc` with no `main` entry point — zero server or
Worker code):

- **URL layout (canonical lowercase `0x…` addresses):**
  - `v1/tokens/{chainId}/{address}.svg` — full 32×32 SVG (pre-composed with
    `a` / `wa` / `stk` / `stkwa` frame when the contract is a framed token)
  - `v1/tokens/{chainId}/{address}.png` — 256×256 PNG (for wallets,
    `wallet_watchAsset`, tokenlists, mobile apps, social cards, and strict
    no-SVG policies)
  - `v1/tokens/{chainId}/{address}_mono.svg` — `currentColor` monochrome SVG
  - `v1/chains/{chainId}.{svg,png}` — numeric chain IDs (mainnets + testnets)
    plus canonical slug paths (`chains/ethereum.svg`)
  - `v1/symbols/{id}.{svg,png}` and `v1/brands/{id}.{svg,png}` — non-address
    fallback
  - `v1/index.json` and `v1/SHA256SUMS` — machine-readable index and integrity
    manifest
- **Native gas tokens:** Seeded at the ERC-7528 sentinel address
  `0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee` on each supported chain.
- **Source of truth:** Optional `addresses` map on `assets/tokens/*.json`,
  seeded from `@aave-dao/aave-address-book/tokenlist` (`devDependency` only)
  via `pnpm icons:sync-addresses` and validated for lowercase hex format,
  known frame IDs, and strict cross-token `(chainId, address)` uniqueness.
- **Keep per-address files out of npm:** `@bgd-labs/icons` on npm stays lean
  (no per-address SVG/PNG duplication in `node_modules`). Only a tiny pure URL
  helper subpath (`@bgd-labs/icons/cdn`, <1 kB) ships in core.
- **Cloudflare Static Assets instead of GitHub Pages:** GitHub Pages imposes a
  100 GB/mo soft bandwidth cap, fixed `max-age=600`, and no custom security
  headers. Cloudflare Workers Static Assets gives unlimited static bandwidth and
  version-controlled `_headers` (`Access-Control-Allow-Origin: *`,
  `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`,
  `Cache-Control: public, max-age=3600, stale-while-revalidate=86400`, and
  `Content-Security-Policy: sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src 'none'`
  on `/v1/*.svg`), plus `not_found_handling: "404-page"` serving a script-free
  `v1/404.html`.
- **Self-hosting:** Every `@bgd-labs/icons` GitHub Release attaches
  `cdn-v1.tar.gz` and `cdn-v1.tar.gz.sha256` so ultra-sensitive apps can vendor
  a verified snapshot onto their own origin with zero third-party runtime traffic.

## Consequences

- Consumers can render icons with zero npm dependencies (`<img src="…">`),
  using either `.svg` or 256×256 `.png`.
- Framed Aave tokens (`aToken`, `wa`/`stataToken`, Umbrella `stk`/`stkwa`) render
  correctly by contract address without runtime React wrappers.
- Moving showcase + CDN hosting from GitHub Pages to Cloudflare requires
  attaching `icons.bgdlabs.com` as a custom domain on the `bgd-icons` static
  assets app (reusing the existing `CLOUDFLARE_API_TOKEN` Workers deploy
  permission).
