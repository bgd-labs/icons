import { execFileSync } from 'child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { branchWarnings, readBaseline } from './baseline.ts'

let repo: string
let plain: string
const git = (...a: string[]) =>
  execFileSync(
    'git',
    ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a],
    {
      stdio: 'ignore',
    },
  )

beforeAll(() => {
  repo = mkdtempSync(join(tmpdir(), 'baseline-repo-'))
  plain = mkdtempSync(join(tmpdir(), 'baseline-plain-'))
  git('init', '-q')
  mkdirSync(join(repo, 'assets'))
  writeFileSync(join(repo, 'assets/old.json'), 'committed')
  git('add', '.')
  git('commit', '-qm', 'init')
  writeFileSync(join(repo, 'assets/old.json'), 'edited')
  writeFileSync(join(repo, 'assets/new.json'), 'uncommitted')
  writeFileSync(join(plain, 'x.json'), 'plain')
})

afterAll(() => {
  rmSync(repo, { recursive: true, force: true })
  rmSync(plain, { recursive: true, force: true })
})

describe('readBaseline', () => {
  it('reads the committed content, not the edited working tree', () => {
    expect(
      readBaseline(join(repo, 'assets/old.json'), { redirected: false }),
    ).toBe('committed')
  })

  it('treats an uncommitted file as absent', () => {
    expect(
      readBaseline(join(repo, 'assets/new.json'), { redirected: false }),
    ).toBeUndefined()
  })

  it('reads the working tree when the asset tree is redirected', () => {
    expect(
      readBaseline(join(repo, 'assets/new.json'), { redirected: true }),
    ).toBe('uncommitted')
  })

  it('ignores commits made on the PR branch after it forked from origin/main', () => {
    const fork = mkdtempSync(join(tmpdir(), 'baseline-fork-'))
    const run = (...a: string[]) =>
      execFileSync(
        'git',
        ['-C', fork, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a],
        { stdio: 'ignore' },
      )
    try {
      run('init', '-q')
      mkdirSync(join(fork, 'assets'))
      writeFileSync(join(fork, 'assets/old.json'), 'on main')
      run('add', '.')
      run('commit', '-qm', 'main')
      run('update-ref', 'refs/remotes/origin/main', 'HEAD')
      writeFileSync(join(fork, 'assets/new.json'), 'icon branch')
      writeFileSync(join(fork, 'assets/old.json'), 'icon branch')
      run('add', '.')
      run('commit', '-qm', 'icon')
      expect(
        readBaseline(join(fork, 'assets/new.json'), { redirected: false }),
      ).toBeUndefined()
      expect(
        readBaseline(join(fork, 'assets/old.json'), { redirected: false }),
      ).toBe('on main')
    } finally {
      rmSync(fork, { recursive: true, force: true })
    }
  })

  it('falls back to the remote branch, not HEAD, when the merge-base is unknown', () => {
    const fork = mkdtempSync(join(tmpdir(), 'baseline-orphan-'))
    const run = (...a: string[]) =>
      execFileSync(
        'git',
        ['-C', fork, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a],
        { stdio: 'ignore' },
      )
    try {
      run('init', '-q')
      mkdirSync(join(fork, 'assets'))
      writeFileSync(join(fork, 'assets/old.json'), 'on main')
      run('add', '.')
      run('commit', '-qm', 'main')
      run('update-ref', 'refs/remotes/origin/main', 'HEAD')
      run('checkout', '-q', '--orphan', 'icon')
      writeFileSync(join(fork, 'assets/new.json'), 'icon branch')
      run('add', '.')
      run('commit', '-qm', 'icon')
      expect(
        readBaseline(join(fork, 'assets/new.json'), { redirected: false }),
      ).toBeUndefined()
      expect(
        readBaseline(join(fork, 'assets/old.json'), { redirected: false }),
      ).toBe('on main')
    } finally {
      rmSync(fork, { recursive: true, force: true })
    }
  })

  it('reads the working tree outside a git work tree', () => {
    expect(readBaseline(join(plain, 'x.json'), { redirected: false })).toBe(
      'plain',
    )
  })
})

describe('branchWarnings', () => {
  function repoWithMain() {
    const dir = mkdtempSync(join(tmpdir(), 'branch-warn-'))
    const run = (...a: string[]) =>
      execFileSync(
        'git',
        ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a],
        { stdio: 'ignore' },
      )
    run('init', '-q', '-b', 'main')
    mkdirSync(join(dir, 'assets'))
    writeFileSync(join(dir, 'assets/a.json'), 'a')
    run('add', '.')
    run('commit', '-qm', 'main')
    run('update-ref', 'refs/remotes/origin/main', 'HEAD')
    return { dir, run }
  }

  it('flags running on main', () => {
    const { dir } = repoWithMain()
    try {
      const w = branchWarnings(dir, 'icon/token-x')
      expect(w).toHaveLength(1)
      expect(w[0]).toMatch(
        /^On main: .*git switch -c icon\/token-x origin\/main/,
      )
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('is quiet on an icon branch that only touches assets and changesets', () => {
    const { dir, run } = repoWithMain()
    try {
      run('switch', '-qc', 'icon/token-x')
      mkdirSync(join(dir, '.changeset'))
      writeFileSync(join(dir, 'assets/x.json'), 'x')
      writeFileSync(join(dir, '.changeset/icon-token-x.md'), 'x')
      run('add', '.')
      run('commit', '-qm', 'icon')
      expect(branchWarnings(dir, 'icon/token-x')).toEqual([])
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('flags a branch that carries unrelated commits since origin/main', () => {
    const { dir, run } = repoWithMain()
    try {
      run('switch', '-qc', 'feat/other')
      writeFileSync(join(dir, 'README.md'), 'x')
      run('add', '.')
      run('commit', '-qm', 'other')
      const w = branchWarnings(dir, 'icon/token-x')
      expect(w).toHaveLength(1)
      expect(w[0]).toMatch(/changes 1 file\(s\) outside .*\(README\.md\)/)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('is empty outside a work tree', () => {
    expect(branchWarnings(plain, 'icon/token-x')).toEqual([])
  })
})
