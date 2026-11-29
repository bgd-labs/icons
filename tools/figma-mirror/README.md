# Figma mirror

A Figma plugin that mirrors `assets/` into a Figma file. The repo is the source of truth. Figma is a generated view of it: never edit icons in Figma and expect them to come back.

The mirror has four pages: **Tokens**, **Chains**, **Brands**, **Frames**. Each icon becomes one component set with two variants, `Variant=Full` and `Variant=Mono`, laid out on a grid sorted by id. The set's description holds the name, symbol, chain id, aliases and brand colour.

## One-time setup

1. `pnpm install`
2. `pnpm figma:build` (builds `dist/code.js`)
3. In Figma desktop: **Plugins, Development, Import plugin from manifest...** and pick `tools/figma-mirror/manifest.json`.

Use an empty or dedicated Figma file for the mirror. The plugin creates the four pages if they are missing.

## Each run

1. `pnpm figma:bundle` writes `tools/figma-mirror/dist/catalogue.json` from the current `assets/`.
2. In Figma: **Plugins, Development, BGD Icons mirror**.
3. Pick `catalogue.json` in the plugin window and press **Rebuild mirror**.

Run it after icon PRs merge, from a checkout of `main`. Re-run `pnpm figma:build` only when the plugin code changes.

## What a rebuild does

- Every node the plugin creates carries plugin data marking it as owned. Anything else on the pages is never touched.
- Icons that are new are created. Icons whose artwork or metadata changed get their variants' artwork replaced in place, so instances used in designs keep working. Unchanged icons are only repositioned. Owned sets whose icon left the catalogue are removed.
- Running it twice in a row changes nothing the second time. The decisions live in `src/plan.ts` (`planMirror`, `reconcile`) and are unit tested. `src/code.ts` only calls the Figma API.

## Files

- `manifest.json`, `ui.html`: plugin manifest and the file-picker window.
- `src/code.ts`: Figma API shell.
- `src/plan.ts`: layout and diff logic.
- `src/bundle.ts`: bundle shape, builder and boundary validation.
- `bundle.ts`: the `pnpm figma:bundle` command.
