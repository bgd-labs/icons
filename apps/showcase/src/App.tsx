import type { IconType } from '@bgd-labs/icons'
import {
  lazy,
  type RefObject,
  Suspense,
  useEffect,
  useRef,
  useState,
} from 'react'
import { COUNTS, TYPES } from './catalog'
import { version as coreVersion } from '../../../packages/core/package.json'
import { COLUMN, GUTTER } from './layout'
import Gallery from './Gallery'
import { prefetchOnIdle } from './lazy-data'
import { CONTRIBUTING_URL, REPO_URL } from './links'
import { href, navigate, useRoute } from './router'
import { type ThemePref, useTheme } from './theme'
import {
  AutoGlyph,
  CloseGlyph,
  GitHubGlyph,
  MoonGlyph,
  SearchGlyph,
  SunGlyph,
} from './ui-icons'

const Docs = lazy(() => import('./Docs'))

export type Density = 'compact' | 'regular' | 'large'

export interface ViewState {
  query: string
  type: IconType | 'all'
  mono: boolean
  density: Density
  wire: boolean
}

export default function App() {
  const route = useRoute()
  const [view, setView] = useState<ViewState>({
    query: '',
    type: 'all',
    mono: false,
    density: 'regular',
    wire: false,
  })
  const update = (patch: Partial<ViewState>) =>
    setView((v) => ({ ...v, ...patch }))

  const searchRefs = [
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
  ]
  const focusSearch = () => {
    const visible = searchRefs.find((r) => r.current?.offsetParent)
    visible?.current?.focus()
    visible?.current?.select()
  }

  useEffect(prefetchOnIdle, [])

  // Global keys. `/` or ⌘K: search. Esc: leave search, then close the
  // inspector. m: mono. w: wireframe. Letters are ignored while typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      const typing =
        !!t &&
        (t.tagName === 'INPUT' ||
          t.tagName === 'TEXTAREA' ||
          t.isContentEditable)
      const mod = e.metaKey || e.ctrlKey
      if ((e.key === '/' && !typing) || (mod && e.key.toLowerCase() === 'k')) {
        e.preventDefault()
        focusSearch()
        return
      }
      if (e.key === 'Escape') {
        if (typing) (t as HTMLElement).blur()
        else if (route.name === 'icon') navigate({ name: 'gallery' })
        return
      }
      if (typing || mod || e.altKey) return
      if (e.key === 'm') setView((v) => ({ ...v, mono: !v.mono }))
      else if (e.key === 'w') setView((v) => ({ ...v, wire: !v.wire }))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const onQuery = (query: string) => {
    update({ query })
    if (route.name === 'docs') navigate({ name: 'gallery' })
  }

  const isDocs = route.name === 'docs'

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="z-30 bg-paper-2 text-ink lg:sticky lg:top-0">
        <div
          className={`${COLUMN} ${GUTTER} flex h-16 items-center gap-8 border-rule bg-paper`}
        >
          <Wordmark />
          <div className="hidden flex-1 lg:block">
            <SearchField
              inputRef={searchRefs[0]}
              value={view.query}
              onChange={onQuery}
              className="mx-auto max-w-[34rem]"
            />
          </div>
          <nav className="-mr-3 ml-auto flex items-center gap-1 text-[14px] lg:ml-0">
            <a
              href={href({ name: isDocs ? 'gallery' : 'docs' })}
              className="px-3 py-2 text-ink-2 transition-colors hover:text-ink"
            >
              {isDocs ? 'Icons' : 'Docs'}
            </a>
            <a
              href={`${CONTRIBUTING_URL}#adding-an-icon`}
              target="_blank"
              rel="noreferrer"
              className="hidden px-3 py-2 text-ink-2 transition-colors hover:text-ink sm:block"
            >
              Contribute
            </a>
            <a
              href={REPO_URL}
              target="_blank"
              rel="noreferrer"
              aria-label="Source on GitHub"
              className="grid size-11 place-items-center text-ink-2 transition-colors hover:text-ink"
            >
              <GitHubGlyph />
            </a>
            <ThemeToggle />
          </nav>
        </div>
      </header>

      {isDocs ? (
        <Suspense
          fallback={
            <div className="grow" role="status" aria-label="Loading docs" />
          }
        >
          <Docs />
        </Suspense>
      ) : (
        <>
          <div className="sticky top-0 z-20 lg:top-16">
            <div className="bg-paper-2 lg:hidden">
              <div className={`${COLUMN} ${GUTTER} border-rule bg-paper pb-4`}>
                <SearchField
                  inputRef={searchRefs[1]}
                  value={view.query}
                  onChange={onQuery}
                />
              </div>
            </div>
            <Toolbar view={view} update={update} />
          </div>
          <Gallery
            view={view}
            update={update}
            route={route}
            onExitTop={focusSearch}
          />
        </>
      )}
    </div>
  )
}

/* The package name is the brand: it's what people type to install it. */
function Wordmark() {
  return (
    <a
      href={href({ name: 'gallery' })}
      className="flex shrink-0 items-baseline gap-2"
      aria-label="@bgd-labs/icons, all icons"
    >
      <span className="font-mono text-[15.5px] font-medium tracking-[-0.015em] text-ink">
        <span className="text-ink-3">@bgd-labs/</span>icons
      </span>
      <span className="nums hidden border border-rule px-1.5 font-mono text-[11px] leading-[18px] text-ink-3 sm:inline">
        v{coreVersion}
      </span>
    </a>
  )
}

function SearchField({
  value,
  onChange,
  inputRef,
  className = '',
}: {
  value: string
  onChange: (v: string) => void
  inputRef: RefObject<HTMLInputElement | null>
  className?: string
}) {
  return (
    <label
      className={`group relative flex h-11 cursor-text items-center gap-3 border border-rule-2 bg-paper-2 pl-3.5 pr-1 transition-colors hover:border-ink-3/60 focus-within:border-ink-3 focus-within:bg-paper ${className}`}
    >
      <SearchGlyph className="shrink-0 text-ink-3" />
      <span className="sr-only">Search icons</span>
      <input
        ref={inputRef}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            document.querySelector<HTMLElement>('[data-cell]')?.focus()
          }
        }}
        placeholder={`Search ${COUNTS.all} icons or paste an address`}
        autoComplete="off"
        spellCheck={false}
        className="min-w-0 grow bg-transparent text-[14px] text-ink outline-none placeholder:text-ink-3 [&::-webkit-search-cancel-button]:hidden"
      />
      {value ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            onChange('')
            inputRef.current?.focus()
          }}
          className="grid size-9 place-items-center text-ink-3 transition-[color,background-color,scale] duration-150 ease-out active:scale-[0.97] hover:text-ink"
        >
          <CloseGlyph />
        </button>
      ) : (
        <kbd className="mr-2 hidden min-w-6 border border-rule-2 bg-paper px-1.5 text-center font-mono text-[11px] leading-[22px] text-ink-3 shadow-[0_1px_0_var(--rule-2)] sm:block">
          /
        </kbd>
      )}
    </label>
  )
}

const THEME_ORDER: ThemePref[] = ['system', 'light', 'dark']
const THEME_LABEL: Record<ThemePref, string> = {
  system: 'Theme: system',
  light: 'Theme: paper',
  dark: 'Theme: graphite',
}

function ThemeToggle() {
  const [pref, setPref] = useTheme()
  const Glyph =
    pref === 'light' ? SunGlyph : pref === 'dark' ? MoonGlyph : AutoGlyph
  return (
    <button
      type="button"
      onClick={() => setPref(THEME_ORDER[(THEME_ORDER.indexOf(pref) + 1) % 3])}
      aria-label={`${THEME_LABEL[pref]}. Switch theme`}
      title={THEME_LABEL[pref]}
      className="grid size-11 place-items-center text-ink-2 transition-[color,scale] duration-150 ease-out hover:text-ink active:scale-[0.97]"
    >
      <Glyph />
    </button>
  )
}

const DENSITIES: { key: Density; label: string }[] = [
  { key: 'compact', label: 'S' },
  { key: 'regular', label: 'M' },
  { key: 'large', label: 'L' },
]

function Toolbar({
  view,
  update,
}: {
  view: ViewState
  update: (p: Partial<ViewState>) => void
}) {
  return (
    <div className="border-y border-rule bg-paper-2/85 backdrop-blur-md">
      <div
        className={`${COLUMN} flex h-13 items-stretch border-rule bg-paper/90`}
      >
        <div
          role="tablist"
          aria-label="Icon type"
          className="flex min-w-0 grow items-stretch gap-1 overflow-x-auto px-2 [mask-image:linear-gradient(to_right,#000_calc(100%-28px),transparent)] [scrollbar-width:none] sm:gap-2 sm:px-5 sm:[mask-image:none]"
        >
          {TYPES.map((t) => {
            const active = view.type === t.key
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => update({ type: t.key })}
                className={`relative flex shrink-0 items-center px-3 text-[14px] tracking-[-0.005em] transition-colors ${
                  active ? 'text-ink' : 'text-ink-3 hover:text-ink-2'
                }`}
              >
                <span className="flex items-baseline gap-2">
                  <span className="font-medium">{t.label}</span>
                  <span className="nums font-mono text-[11.5px] text-ink-3">
                    {COUNTS[t.key]}
                  </span>
                </span>
                <span
                  aria-hidden
                  className={`absolute inset-x-3 -bottom-px h-0.5 bg-ink transition-transform duration-300 ease-out-expo ${
                    active ? 'scale-x-100' : 'scale-x-0'
                  }`}
                />
              </button>
            )
          })}
        </div>
        <div className="flex shrink-0 items-center gap-3 border-l border-rule px-3 sm:gap-4 sm:px-8">
          <Segmented
            label="Colouring"
            value={view.mono ? 'mono' : 'full'}
            options={[
              { key: 'full', label: 'Full' },
              { key: 'mono', label: 'Mono' },
            ]}
            onChange={(k) => update({ mono: k === 'mono' })}
            hint="M"
          />
          <div className="hidden sm:block">
            <Segmented
              label="Cell size"
              value={view.density}
              options={DENSITIES}
              onChange={(k) => update({ density: k })}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

export function Segmented<K extends string>({
  label,
  value,
  options,
  onChange,
  hint,
}: {
  label: string
  value: K
  options: { key: K; label: string }[]
  onChange: (k: K) => void
  hint?: string
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      title={hint ? `${label} (${hint})` : label}
      className="flex h-8 items-stretch gap-0.5 bg-paper-3 p-[3px]"
    >
      {options.map((o) => {
        const active = o.key === value
        return (
          <button
            key={o.key}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.key)}
            className={`relative min-w-7 px-2.5 text-[12.5px] font-medium transition-[color,background-color,box-shadow,scale] duration-150 ease-out before:absolute before:inset-x-0 before:-inset-y-[9px] active:scale-[0.97] ${
              active
                ? 'bg-paper text-ink shadow-[0_0_0_1px_var(--rule-2),0_1px_2px_-1px_rgb(0_0_0/0.12)]'
                : 'text-ink-3 hover:text-ink'
            }`}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
