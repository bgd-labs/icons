#!/usr/bin/env tsx

// pnpm figma:bundle: write dist/catalogue.json for the Figma plugin to load.
// Reads assets/ through the same catalogue loader the build uses (so
// ICONS_ASSETS_DIR applies), with deterministic ordering and no timestamps,
// so an unchanged catalogue yields a byte-identical file.

import { mkdirSync, writeFileSync } from 'fs'
import { dirname, resolve } from 'path'
import { fileURLToPath } from 'url'
import { loadCatalogue } from '../../scripts/lib/catalogue.ts'
import { buildBundle } from './src/bundle.ts'

const out = resolve(
  dirname(fileURLToPath(import.meta.url)),
  'dist',
  'catalogue.json',
)
const bundle = buildBundle(loadCatalogue())
mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, JSON.stringify(bundle))
console.log(
  `Wrote ${out} (${bundle.icons.length} icons, ${bundle.frames.length} frames)`,
)
