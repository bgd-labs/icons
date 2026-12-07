import { version as coreVersion } from '../../../packages/core/package.json'
import { version as reactVersion } from '../../../packages/react/package.json'
import { BGD_LABS_URL, CONTRIBUTING_URL, REPO_URL } from './links'
import { href } from './router'

const link = 'text-xs font-medium text-ink-4 transition-colors hover:text-ink'

function Dot() {
  return <span aria-hidden className="size-1 rounded-full bg-rule-2" />
}

export function Footer({ width = 'max-w-5xl' }: { width?: string }) {
  return (
    <footer className="border-t border-rule">
      <div
        className={`mx-auto flex ${width} flex-wrap items-center justify-center gap-3 border-x border-rule px-4 py-3`}
      >
        <a href={BGD_LABS_URL} className={link}>
          BGD Labs
        </a>
        <Dot />
        <a href={REPO_URL} target="_blank" rel="noreferrer" className={link}>
          GitHub
        </a>
        <Dot />
        <a href={href({ name: 'docs' })} className={link}>
          Docs
        </a>
        <Dot />
        <a
          href={`${CONTRIBUTING_URL}#adding-an-icon`}
          target="_blank"
          rel="noreferrer"
          className={link}
        >
          Add an icon
        </a>
        <Dot />
        <span className="nums text-xs text-ink-4">
          icons {coreVersion} · icons-react {reactVersion}
        </span>
      </div>
    </footer>
  )
}
