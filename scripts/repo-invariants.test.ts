// Repo rules that used to live as prose in AGENTS.md / CONTEXT.md. Each one
// is checked here instead, so breaking it fails CI rather than relying on a
// reader to remember it.

import { execFileSync } from 'child_process'
import { existsSync, readFileSync, readdirSync } from 'fs'
import { dirname, join, resolve } from 'path'
import { fileURLToPath } from 'url'
import { describe, expect, it } from 'vitest'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const readJson = (p: string) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'))

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)],
  )
}

describe('package boundaries', () => {
  it('@bgd-labs/icons has zero runtime dependencies', () => {
    const pkg = readJson('packages/core/package.json')
    expect(pkg.dependencies ?? {}).toEqual({})
    expect(pkg.peerDependencies ?? {}).toEqual({})
  })

  it('@bgd-labs/icons-react takes React as a peer, never a dependency', () => {
    const pkg = readJson('packages/react/package.json')
    expect(pkg.dependencies?.react).toBeUndefined()
    expect(pkg.peerDependencies?.react).toBeDefined()
    expect(pkg.dependencies?.['@bgd-labs/icons']).toBe('workspace:*')
  })
})

// Consumers' single-icon imports only tree-shake when every generated
// forwardRef is marked pure and displayName assignments are dead in
// production. fixtures/consumer/tree-shake.mjs proves the bundle outcome;
// this pins the generator output that produces it, with a pointed message.
describe('generated React components stay tree-shakeable', () => {
  const dir = join(ROOT, 'packages/react/src/generated')
  const files = existsSync(dir)
    ? walk(dir).filter((f) => f.endsWith('.tsx'))
    : []

  it('generated components exist (run `pnpm generate`)', () => {
    expect(files.length).toBeGreaterThan(0)
  })

  it('every forwardRef call carries /* @__PURE__ */', () => {
    const offenders = files.filter((f) => {
      const src = readFileSync(f, 'utf8')
      const calls = src.match(/forwardRef\s*</g)?.length ?? 0
      const pure = src.match(/\/\* @__PURE__ \*\/ forwardRef\s*</g)?.length ?? 0
      return calls !== pure
    })
    expect(offenders).toEqual([])
  })

  it('every displayName assignment sits behind the NODE_ENV gate', () => {
    const gate =
      "if (typeof process !== 'undefined' && process.env.NODE_ENV !== 'production') {"
    const offenders = files.filter((f) => {
      const lines = readFileSync(f, 'utf8').split('\n')
      return lines.some(
        (line, i) =>
          /\.displayName\s*=/.test(line) && lines[i - 1]?.trim() !== gate,
      )
    })
    expect(offenders).toEqual([])
  })
})

// Docs drift: a command or path a doc tells you to use must exist.
describe('docs only cite things that exist', () => {
  const docs = execFileSync('git', ['ls-files', '*.md', '*.mdc'], {
    cwd: ROOT,
    encoding: 'utf8',
  })
    .split('\n')
    .filter((f) => f && !/(^|\/)CHANGELOG\.md$|^\.changeset\//.test(f))
  const scripts = new Set(Object.keys(readJson('package.json').scripts))
  const PNPM_BUILTINS = new Set(['install', 'exec', 'dlx', 'add', 'run'])
  const TOP = new Set(
    readdirSync(ROOT).filter((n) => n !== 'node_modules' && n !== '.git'),
  )

  it.each(docs)('%s', (doc) => {
    const text = readFileSync(join(ROOT, doc), 'utf8')
    const problems: string[] = []

    for (const [, cmd] of text.matchAll(/\bpnpm ([a-z][a-z0-9:_-]*)/g)) {
      if (!PNPM_BUILTINS.has(cmd) && !scripts.has(cmd)) {
        problems.push(`pnpm ${cmd}: no such root script`)
      }
    }

    const cited = [
      ...[...text.matchAll(/`([^`\s]+)`/g)].map((m) => m[1]),
      ...[...text.matchAll(/\]\((\.{0,2}\/?[^)#\s]+)(?:#[^)]*)?\)/g)].map(
        (m) => m[1],
      ),
    ]
    for (const raw of cited) {
      if (/^[a-z]+:|[<>{}*$]/.test(raw)) continue
      const rel = raw.replace(/^\.\//, '')
      const base = /^\.\.?\//.test(raw) ? dirname(join(ROOT, doc)) : ROOT
      const head = rel.split('/')[0]
      const anchored =
        /^\.\.?\//.test(raw) || (rel.includes('/') && TOP.has(head))
      if (!anchored) continue
      if (!existsSync(resolve(base, rel))) problems.push(`missing path: ${raw}`)
    }

    expect(problems).toEqual([])
  })
})
