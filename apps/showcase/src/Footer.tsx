import { version as coreVersion } from '../../../packages/core/package.json'
import { version as reactVersion } from '../../../packages/react/package.json'
import { BGD_LABS_URL, CONTRIBUTING_URL, REPO_URL } from './links'
import { COLUMN, GUTTER } from './layout'
import { href } from './router'

const link = 'text-ink-2 transition-colors hover:text-ink'

export function Footer() {
  return (
    <footer className="border-t border-rule">
      <div
        className={`${COLUMN} ${GUTTER} flex flex-wrap items-center gap-x-6 gap-y-3 border-rule bg-paper py-7 text-[13px]`}
      >
        <a href={BGD_LABS_URL} className={link}>
          BGD Labs
        </a>
        <a href={REPO_URL} target="_blank" rel="noreferrer" className={link}>
          GitHub
        </a>
        <a href={href({ name: 'docs' })} className={link}>
          Docs
        </a>
        <a
          href={CONTRIBUTING_URL}
          target="_blank"
          rel="noreferrer"
          className={link}
        >
          Add an icon
        </a>
        <span className="nums ml-auto font-mono text-[11px] text-ink-3">
          icons {coreVersion} · icons-react {reactVersion} · MIT
        </span>
      </div>
    </footer>
  )
}
