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

Check `assets/<type>s/` on `origin/main` first. If the id exists there, this is an update: use `--update`. Create versus update is decided by the tree your branch forked from (`git merge-base HEAD origin/main`), never by files an earlier run left behind or commits already on the icon branch, so a new icon stays a create however often you re-run its draft.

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

`id` is required for chains and brands and optional for tokens. `chainId` is chains only. `brandColor` and `mono` are optional. When `brandColor` is missing the dominant colour of the artwork is used, and when `mono` is missing it is derived from the full art (step 5).

For `--update` the draft needs only `type`, `id`, `name` and `sources`. Every field and SVG the draft omits keeps its committed value: `chainId`, `symbol`, `brandColor`, `aliases`, `bundle`, `crossType`, and both SVGs. `full` is optional. The mono is rebuilt only when the draft supplies `mono` or sets `"deriveMono": true`. A rename-only update therefore changes the name and nothing else.

## 4. Branch, then run the tool

Branch from `origin/main`, not from whatever branch the session is on, so the PR carries only this icon. The tool judges create versus update against the point where your branch forked from `origin/main`, so commits you add to the icon branch never turn the icon into an update.

```bash
git fetch origin && git switch -c icon/<type>-<id> origin/main
```

If the branch already exists from an earlier run of this task, `git switch icon/<type>-<id>` instead.

```bash
pnpm icon:add <scratch>/draft.json            # new icon
pnpm icon:add <scratch>/draft.json --update   # fix an existing one
```

It fits the visible artwork onto the 32x32 canvas, optimises it with the repo's id prefixes, writes the triplet and `.changeset/icon-<type>-<id>.md`, runs the same per-file checks as `pnpm validate` (including the sanitizer parity gate), and prints a JSON report. Errors exit non-zero before anything is written. Read the `errors` and fix the draft or pick another source. Alias and id collisions are checked against the live catalogue: same-type clashes are errors, cross-type clashes are warnings.

## 5. Look at the preview

Open `.icon-previews/<type>-<id>.png` with an image reader and look at it. Light panel on the left, dark on the right. Top row is the full variant, bottom row the mono variant, each at 16, 32 and 64 px, enlarged without smoothing.

- The mono is derived mechanically when the draft has no `mono`: dark and coloured shapes become `currentColor`, light (near-white) shapes become knockouts through a `<mask>`, respecting paint order. A white backing disc disappears and a white glyph on a coloured disc becomes a hole in it. Nothing is redrawn. The tool then renders both variants and refuses, with a message, a mono that paints the light and dark parts of the full art alike. That check only catches a mono that is flattened almost entirely. It passes a mono that loses one of several light details, and it cannot tell a correct mono from its inverse, because existing monos use both polarities. So `ok: true` is not a review: compare the bottom row with the top row detail by detail.
- `monoAutoDerived: true` still means a person should look at the bottom row. Gradients are averaged to one colour, strokes follow their fill, and very fine detail can vanish at 16px. If that happens, look for an official single-colour logo in the source kit and give it as `mono` in the draft, then re-run. Do not edit or select geometry from the full art to build a cutout yourself.
- If the tool refuses with "no dark or coloured shapes", the full art is all light. Find a mono in the kit, or stop and report.
- If the full variant is cropped, off-centre, or has a visible square behind a round mark, check the source canvas and try another source file.
- Do not accept an icon you have not looked at.

Re-running the same draft (after changing only the files it points to) is safe: a plain re-run is still a create and rewrites byte-identical files. Do not add `--update` to an icon that is not committed yet.

## 6. Verify and open the PR

```bash
pnpm build && pnpm exec vitest run && pnpm format:check
```

Then, from the repo root, on the branch step 4 created:

```bash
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
