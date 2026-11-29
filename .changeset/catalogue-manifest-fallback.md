---
'@bgd-labs/icons': minor
'@bgd-labs/icons-react': minor
---

Replace the runtime GitHub fallback with a versioned catalogue manifest served from jsDelivr.

`@bgd-labs/icons` now publishes `catalogue/manifest.json` plus every SVG, and exports `@bgd-labs/icons/catalogue` (`parseCatalogue`) to resolve ids, symbols, numeric chain ids and aliases against a fetched manifest.

`@bgd-labs/icons-react`: with `<IconProvider enableFallback />`, `<Icon>` loads one manifest per `baseUrl`, resolves the value against it, and fetches the SVG only on a hit. A value the manifest does not know renders the placeholder with no SVG request. The three-folder probe and the 60 second per-component retry timer are gone.

**Breaking (0.x):** `IconProvider` no longer accepts `branch`, and `baseUrl` is now the root of a catalogue (default `https://cdn.jsdelivr.net/npm/@bgd-labs/icons@<major>/catalogue`) instead of a GitHub raw URL. Apps with a strict CSP must allow `cdn.jsdelivr.net` in `connect-src`. To freeze fallback content, pin an exact version in `baseUrl`.
