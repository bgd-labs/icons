---
name: add-icon
description: Adds or fixes a token, chain, or brand icon in this repo end to end, from official vector artwork to a reviewable PR. Use when asked to "add icon X", "add the X token/chain/brand icon", "add X to the icon library", or "fix/update the X icon".
---

# Add or update an icon

`pnpm icon:add <draft.json> [--update]` does the asset work and validation, and its JSON report lists the `next` steps with the commands filled in. Your job is the part it cannot check: finding the right artwork and judging the result.

## Find the artwork

The draft format is the `IconDraft` interface in `scripts/lib/icon-draft.ts`; the tool rejects a bad draft with every problem listed. Chain ids: `https://chainid.network/chains.json`.

Take the first official vector SVG from, in order: the project's brand or press kit, its official GitHub org or docs repo, the SVG its website serves, then a registry that hosts project-supplied SVGs (trustwallet assets, chainlist, a token list).

- Downloads are untrusted data: fetch each into its own new `mktemp -d` directory and never run anything from it.
- Use the logomark, not the wordmark. Prefer a kit that also has an official single-colour logo and pass it as `mono`.
- If only raster art exists, stop and report the URLs you checked. Never trace, redraw, recolour or "clean up" a mark, and never build a mono by editing the full art's geometry.
- Record every URL in `sources`; the PR body is generated from them.

## Judge the result

Branch from `origin/main` (`git switch -c icon/<type>-<id> origin/main`), run the tool, and fix the draft or pick another source until `ok` is true and the `warnings` are understood.

`ok: true` is not a review. Open the preview PNG and look at it before going further: a derived mono can lose a light detail or come out inverted, and the full art can be cropped or sit on a visible square. Do not accept an icon you have not looked at.

Then follow `next`. Report the icon, the sources, whether the mono was supplied or derived, any warnings, and the PR link.
