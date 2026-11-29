# The runtime fallback reads a versioned catalogue manifest, not GitHub

Supersedes the branch-pinning guidance in ADR-0003. The fallback stays
opt-in; what it fetches, and from where, changes.

The old fallback built `raw.githubusercontent.com/bgd-labs/icons/<branch>/
assets/<type>/<id>_<variant>.svg` from the value it was given and hoped a
file with that name existed. Three things were wrong with that:

1. **Pinning made it useless.** ADR-0003 told apps to pin `branch` to
   their installed tag. Every asset at a tag already ships in that
   package, so a pinned fallback could not return anything the bundle
   lacked. Checked against the repo: 169 of 169 assets at a tag resolve
   in the matching package. The default `main` was the only setting that
   ever hit, and it serves unreleased content.
2. **It matched filenames, not identities.** A numeric chain id such as
   `<Icon value={99999} type="chain" />` fetched `chains/99999_full.svg`,
   which cannot exist. Symbols and aliases added after the installed
   release never hit either, because the fallback skipped the resolver
   that knows them.
3. **Misses were expensive.** An untyped miss probed all three type
   folders, and each mounted component re-armed a retry every 60 seconds
   per URL.

The fallback now reads a catalogue published with the core package. The
build writes `packages/core/catalogue/manifest.json` (format 1) and every
SVG under `catalogue/{tokens,chains,brands}/`. The manifest carries the
same string tables `generate` already emits into
`src/generated/{meta,aliases}.ts` and decodes with the same codec, so
there is one format. It is fetched from jsDelivr, which serves the npm
tarball: by default `https://cdn.jsdelivr.net/npm/@bgd-labs/icons@<major>/catalogue`,
with `<major>` derived from the core package version at generate time.

`@bgd-labs/icons/catalogue` exports `parseCatalogue(raw)`, which validates
the untrusted JSON at the boundary (anything but format 1 with string
tables is `null`) and returns a resolver that answers `resolve`, `getMeta`
and `svgPath` exactly like the bundled one. The React fallback loads one
manifest per `baseUrl`, resolves the caller's raw value against it with
the explicit type if given, and fetches the SVG only on a hit. A miss
renders the placeholder with zero SVG requests.

## Consequences

- The fallback can now render icons the installed package does not ship:
  new symbols, new aliases, numeric chain ids, new assets. That is its
  reason to exist, and it is bounded to released versions on npm instead of
  whatever is on `main`.
- Default content tracks the latest release inside the major. An app that
  wants the fallback frozen sets
  `baseUrl="https://cdn.jsdelivr.net/npm/@bgd-labs/icons@0.6.3/catalogue"`.
  `baseUrl` may also point at any host serving the same layout.
- `IconProvider` loses `branch` and its dev warning. This is a breaking
  change in a 0.x package.
- The runtime dependency moves from `raw.githubusercontent.com` to
  `cdn.jsdelivr.net`; apps with a CSP must allow that origin (or their
  own `baseUrl`) in `connect-src`. Requests still reveal viewed-asset
  metadata to the host, and the fallback stays off by default.
- Request count per page is bounded: one manifest fetch per `baseUrl`
  (shared; a failed load is retried by a later mount, never by a timer)
  plus at most one SVG fetch per resolved icon and variant. The manifest
  is about 12 kB raw and 3.3 kB brotli at 169 assets.
- A manifest id is used as a URL path segment, so `parseCatalogue` treats
  an id that is not a plain filename as a miss. A hostile or corrupt
  manifest cannot steer the fallback to another path on the host.
- Fetched SVGs still pass through the single sanitizer (ADR-0006).
- The manifest `format` is the compatibility switch. A future format bump
  makes older clients treat the new manifest as absent, so they show the
  placeholder instead of mis-decoding.
