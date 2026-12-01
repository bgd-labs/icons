---
'@bgd-labs/icons': patch
'@bgd-labs/icons-react': patch
---

Audit all icon metadata and optimize SVGs across the library: fix incorrect token names/symbols (`mUSD`, `USDm`, `srUSDe`, `PT-eUSDe`, `eUSDe`, `LINK`), add missing chain and token aliases, fix/populate `brandColor` values, remove stale `crossType` flags, upgrade SVGO optimization, and strip redundant clipPaths, occluded white backing discs, duplicate paths, and repeated gradients (-105.3 KB raw SVG size).
