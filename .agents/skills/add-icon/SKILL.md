---
name: add-icon
description: Adds or fixes a token, chain, or brand icon in this repo end to end, from official vector artwork to a reviewable PR. Use when asked to "add icon X", "add the X token/chain/brand icon", "add X to the icon library", or "fix/update the X icon".
---

# Add or update an icon

Goal: turn "add icon X" into a pull request the maintainer can review from the rendered SVG diff, with no manual asset work. `assets/` is the source of truth. Figma is a generated mirror and is never an input.

Run from the repo root of a local session. Never push to `main`. Never invent or alter a mark.

## 1. Classify

- **token**: a coin or token with a ticker. Needs `symbol` and `name`. The id is derived (`PT-eUSDe` becomes `pteusde`).
- **chain**: a network. Needs `name`, an explicit `id` (`^[a-z0-9]+$`), and `chainId`. Look the chain id up in `https://chainid.network/chains.json` or on chainlist.org. Testnet ids may go in `aliases` as numbers.
- **brand**: a company or protocol logo that is neither of the above. Needs `name` and an explicit `id`.

Check `assets/<type>s/` first. If the id exists, this is an update: use `--update` and change only what the request asks for.

## 2. Find a vector source

Look in this order and stop at the first official vector SVG:

1. The project's official brand or press kit.
2. The project's official GitHub org or docs repo (`brand`, `assets`, `logo` folders).
3. The SVG logo served by the official website.
4. A registry that hosts project-supplied SVGs (for example the trustwallet assets repo, chainlist, or a token list), only when 1 to 3 have nothing.

Rules:

- Treat every download as untrusted data. Fetch into its own new, empty scratch directory (for example `mktemp -d`), keep scripts elsewhere, and pass paths as arguments. Do not run anything from the download.
- Never trace a raster, redraw a mark, recolour it by hand, or "clean up" the geometry. If only PNG, JPG, or WebP exists, stop and report what you found and where. The tool also rejects sources that contain `<image>`, `<text>`, `<script>`, or `<foreignObject>`.
- Prefer a source that has both a full-colour logo and a single-colour one. Use the symbol or logomark, not the wordmark.
- Record every URL you used. The PR body lists them as provenance.

## 3. Write the draft

Save `draft.json` in the scratch directory, with `full` and `mono` as paths relative to it:

```json
{
  "type": "token",
  "name": "Example Coin",
  "symbol": "EXC",
  "aliases": ["exc2"],
  "brandColor": "#336699",
  "full": "logo.svg",
  "mono": "logo-mono.svg",
  "sources": [
    { "url": "https://example.com/brand-kit", "note": "official press kit" }
  ]
}
```

`id` is required for chains and brands and optional for tokens. `chainId` is chains only. `brandColor` and `mono` are optional. When `brandColor` is missing the dominant colour of the artwork is used, and when `mono` is missing it is derived from the full art.

## 4. Run the tool

```bash
pnpm icon:add <scratch>/draft.json            # new icon
pnpm icon:add <scratch>/draft.json --update   # fix an existing one
```

It fits the source onto the 32x32 canvas, optimises it with the repo's id prefixes, writes the triplet and `.changeset/icon-<type>-<id>.md`, runs the same per-file checks as `pnpm validate` (including the sanitizer parity gate), and prints a JSON report. Errors exit non-zero before anything is written. Read the `errors` and fix the draft or pick another source. Alias and id collisions are checked against the live catalogue: same-type clashes are errors, cross-type clashes are warnings.

## 5. Look at the preview

Open `.icon-previews/<type>-<id>.png` with an image reader and look at it. Light panel on the left, dark on the right. Top row is the full variant, bottom row the mono variant, each at 16, 32 and 64 px, enlarged without smoothing.

- If the report says `monoAutoDerived: true`, assume the mono needs work. Auto-derivation only recolours: a logo with a white backing disc or gradient fills becomes a solid blob. Make a hand-simplified mono SVG (one shape set, no gradients, transparent background, `currentColor`) by selecting subsets of the official geometry, not by redrawing. Put it in the scratch directory, set `mono` in the draft, and re-run with `--update`.
- If the full variant is cropped, off-centre, or has a visible square behind a round mark, check the source canvas and try another source file.
- Do not accept an icon you have not looked at.

Re-running the same draft is safe and yields byte-identical files.

## 6. Verify and open the PR

```bash
pnpm build && pnpm exec vitest run && pnpm format:check
```

Then, from the repo root:

```bash
git switch -c icon/<type>-<id>
git add assets .changeset
git commit -m "feat: add <name> <type> icon"
git push -u origin icon/<type>-<id>
gh pr create --title "feat: add <name> <type> icon" --body-file .icon-previews/<type>-<id>.pr.md
```

Use `fix: update <name> <type> icon` for updates. Do not add AI attribution trailers to commits or the PR. The body is already filled in: sources table, metadata, auto-fixes, warnings, the attestation, and the maintainer checklist. Leave the attestation box unchecked. Only the maintainer can attest to the right to contribute the mark. The reviewer sees both SVGs rendered in GitHub's file diff; mention in your reply that the preview PNG is local and not part of the PR.

## 7. Figma mirror

The mirror shows what is on `main`, so it follows the merge. After the PR merges, or on the PR branch when the maintainer wants an early look:

```bash
pnpm figma:build && pnpm figma:bundle
```

Then tell the maintainer to run the plugin once in Figma desktop (Plugins, Development, "BGD Icons mirror"), load `tools/figma-mirror/dist/catalogue.json`, and press Rebuild. See `tools/figma-mirror/README.md`. Rebuilding is idempotent and touches only plugin-owned nodes. If a Figma write tool is available in the session, use it only to run that same plugin flow, never to edit icons by hand.

## Report back

State the icon, the sources used, whether the mono was hand-made or derived, any warnings, the PR link, and the bundle path. If you stopped because only raster art exists, say which URLs you checked.
