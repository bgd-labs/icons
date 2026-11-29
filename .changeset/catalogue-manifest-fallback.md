---
'@bgd-labs/icons': minor
'@bgd-labs/icons-react': minor
---

Replace the runtime GitHub fallback with a versioned catalogue manifest served from jsDelivr.

`@bgd-labs/icons` now publishes `catalogue/v1/manifest.json` plus every SVG, and exports `@bgd-labs/icons/catalogue` (`parseCatalogue`) to resolve ids, symbols, numeric chain ids and aliases against a fetched manifest.

`@bgd-labs/icons-react`: with `<IconProvider enableFallback />`, `<Icon>` loads one manifest per `baseUrl`, resolves the value against it, and fetches the SVG only on a hit. A value the manifest does not know renders the placeholder with no SVG request. On the default URL, SVGs load from the exact release that published the manifest. A failed manifest load retries through one shared, backed-off timer and re-renders waiting icons when it succeeds. The three-folder probe and the 60 second per-component retry timer are gone. Values such as `constructor` or `__proto__` no longer resolve to Object.prototype members.

**Breaking (0.x):** `IconProvider` no longer accepts `branch`, and `baseUrl` is now the root of a catalogue (default `https://cdn.jsdelivr.net/npm/@bgd-labs/icons@<major>/catalogue/v1`) instead of a GitHub raw URL. Apps with a strict CSP must allow `cdn.jsdelivr.net` in `connect-src`. To freeze fallback content, pin an exact version in `baseUrl`.
