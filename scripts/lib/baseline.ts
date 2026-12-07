// The "before" state of an asset file, as `pnpm icon:add` judges create vs
// update. It is the tree the PR branch forked from (merge-base of HEAD and
// origin/main, or HEAD when there is no origin/main), so neither files an
// earlier run left behind nor commits already on the PR branch turn a new
// icon into an update when its draft is run again. Outside a git work tree, or when the asset tree is redirected
// (ICONS_ASSETS_DIR), there is no HEAD to consult and the working tree is
// the baseline.

import { execFileSync } from 'child_process'
import { existsSync, readFileSync } from 'fs'
import { basename, dirname } from 'path'

function inWorkTree(dir: string): boolean {
  try {
    return (
      execFileSync('git', ['rev-parse', '--is-inside-work-tree'], {
        cwd: dir,
        encoding: 'utf-8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim() === 'true'
    )
  } catch {
    return false
  }
}

function git(dir: string, args: string[]): string {
  return execFileSync('git', args, {
    cwd: dir,
    encoding: 'utf-8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim()
}

// origin/HEAD covers remotes whose default branch is not `main`. When the
// merge-base cannot be computed (a shallow clone that fetched past the fork
// point), the remote branch itself is a better "before" than HEAD, which
// would count the icon branch's own commits.
function baseRef(dir: string): string {
  for (const remote of ['origin/main', 'origin/HEAD']) {
    try {
      git(dir, ['rev-parse', '--verify', '--quiet', `${remote}^{commit}`])
    } catch {
      continue
    }
    try {
      return git(dir, ['merge-base', 'HEAD', remote])
    } catch {
      return remote
    }
  }
  return 'HEAD'
}

function fromBase(path: string): string | undefined {
  try {
    const ref = baseRef(dirname(path))
    return execFileSync('git', ['show', `${ref}:./${basename(path)}`], {
      cwd: dirname(path),
      encoding: 'utf-8',
      maxBuffer: 16 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
  } catch {
    return undefined
  }
}

/** Contents of `path` in the baseline tree, or undefined when absent. */
export function readBaseline(
  path: string,
  opts: { redirected: boolean },
): string | undefined {
  if (
    !opts.redirected &&
    existsSync(dirname(path)) &&
    inWorkTree(dirname(path))
  ) {
    return fromBase(path)
  }
  return existsSync(path) ? readFileSync(path, 'utf-8') : undefined
}

const PR_PATHS = /^(assets|\.changeset)\//

/**
 * What is wrong with opening an icon PR from the current branch: being on the
 * default branch, or carrying commits outside assets/ and .changeset/ since
 * the fork point (the PR would ship them too). Empty outside a work tree.
 */
export function branchWarnings(dir: string, prBranch: string): string[] {
  if (!inWorkTree(dir)) return []
  const warnings: string[] = []
  const current = git(dir, ['branch', '--show-current'])
  if (current === '' || current === 'main' || current === 'master') {
    warnings.push(
      `On ${current || 'a detached HEAD'}: move to a PR branch before committing: git switch -c ${prBranch} origin/main (the written icon files come along).`,
    )
  }
  const base = baseRef(dir)
  if (base !== 'HEAD') {
    const foreign = git(dir, ['diff', '--name-only', base, 'HEAD'])
      .split('\n')
      .filter((f) => f && !PR_PATHS.test(f))
    if (foreign.length > 0) {
      warnings.push(
        `This branch already changes ${foreign.length} file(s) outside assets/ and .changeset/ since origin/main (${foreign.slice(0, 3).join(', ')}), so its PR would carry them. Start the icon branch from origin/main: git switch -c ${prBranch} origin/main.`,
      )
    }
  }
  return warnings
}
