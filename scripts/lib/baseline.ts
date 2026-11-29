// The "before" state of an asset file, as `pnpm icon:add` judges create vs
// update. It is the committed tree (`git show HEAD:<path>`), so a draft that
// already ran once, leaving uncommitted files behind, is still a create when
// run again. Outside a git work tree, or when the asset tree is redirected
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

function fromHead(path: string): string | undefined {
  try {
    return execFileSync('git', ['show', `HEAD:./${basename(path)}`], {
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
    return fromHead(path)
  }
  return existsSync(path) ? readFileSync(path, 'utf-8') : undefined
}
