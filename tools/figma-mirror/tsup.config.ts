import { defineConfig } from 'tsup'

// Figma loads one self-contained script into its plugin sandbox: no imports,
// no node built-ins. IIFE at an older target keeps the sandbox parser happy.
export default defineConfig({
  entry: { code: 'src/code.ts' },
  format: ['iife'],
  target: 'es2017',
  platform: 'neutral',
  outDir: 'dist',
  outExtension: () => ({ js: '.js' }),
  clean: false,
  dts: false,
  sourcemap: false,
})
