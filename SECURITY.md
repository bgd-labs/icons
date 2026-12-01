# Security Policy

## Reporting a vulnerability

Please report security issues privately via GitHub's
[private vulnerability reporting](https://github.com/bgd-labs/icons/security/advisories/new)
(Security → Report a vulnerability on the repository). Do not open a public
issue for a security report.

We aim to acknowledge reports within a few business days.

## Supported versions

Security fixes target the latest published release of `@bgd-labs/icons` and
`@bgd-labs/icons-react`.

## Security model

A few notes on the runtime surface, so reports can be scoped accurately:

- **Core (`@bgd-labs/icons`)** has zero runtime dependencies and performs no
  network or filesystem access. It ships static SVG strings and metadata.

- **SVG sanitization.** The React package renders SVG markup through a
  sanitizer (`sanitizeSvgRoot`) that strips scripts, event handlers, and
  external references before the markup is turned into React elements. The
  same sanitization runs over bundled assets and over anything fetched by
  the network fallback.

- **Network fallback (opt-in).** `<Icon>` can fetch an SVG at runtime, but
  **only** when a consumer mounts `<IconProvider enableFallback />`. It is
  disabled by default. When enabled it loads a catalogue manifest from
  `cdn.jsdelivr.net` (or the consumer's own `baseUrl`), resolves the value
  against it, and fetches at most one SVG for a hit and none for a miss.
  The manifest is validated at the boundary, ids that are not plain
  filenames are rejected, fetched markup is sanitized before rendering,
  requests time out, and failures are negatively cached. Enabling the
  fallback introduces a runtime dependency on the CDN and reveals
  viewed-asset metadata to it; this is documented and intentional, and is
  the appropriate area to scrutinize. See
  `docs/adr/0007-catalogue-manifest-fallback.md`.

- **Static address CDN (`icons.bgdlabs.com/v1/`).** Pure static files hosted on
  Cloudflare Workers Static Assets with no `main` script (zero runtime JS). Always load CDN URLs via
  `<img src="…">` (or CSS `background-image` / `mask-image`) with
  `referrerpolicy="no-referrer"` — never `fetch()` + `innerHTML`. Served `.svg`
  files include `Content-Security-Policy: sandbox` and
  `X-Content-Type-Options: nosniff`; `.png` (256×256) is provided alongside
  every `.svg` for wallets, mobile apps, and policies that disallow SVG
  altogether. Consumers that cannot rely on any third-party image host at
  runtime can self-host the verified `cdn-v1.tar.gz` release archive from their
  own origin. See `docs/adr/0008-static-address-cdn.md`.

If you believe sanitization can be bypassed, that is a valid and welcome
report.
