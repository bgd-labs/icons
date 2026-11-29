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
