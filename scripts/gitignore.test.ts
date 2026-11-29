import { execFileSync } from 'child_process'
import { describe, expect, it } from 'vitest'

const ignored = (path: string) => {
  try {
    execFileSync('git', ['check-ignore', '-q', path], { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

describe('.gitignore', () => {
  it.each(['.env', 'packages/core/.env', 'apps/x/.dev.vars'])(
    'keeps local secrets out of git: %s',
    (path) => {
      expect(ignored(path)).toBe(true)
    },
  )
})
