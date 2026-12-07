# Icons

Before calling a change done, run what CI runs: `pnpm build`, `pnpm exec vitest run`, `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, and `pnpm check:consumers` when generated components change.

- `src/generated/` is output. Change `scripts/generate.ts`, never the generated files.
- `resolve` is one normalisation rule plus one flat map lookup. Do not add fuzzy, prefix or network matching; extend aliases in asset metadata instead.
- Icon art comes only from official vector files. Never trace, redraw or hand-recolour a mark.

Domain words: `CONTEXT.md`. Design decisions and their reasons: `docs/adr/`.
