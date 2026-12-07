import type { IconMeta, IconType } from '@bgd-labs/icons'
import { getTypedMeta } from '@bgd-labs/icons'
import { Icon } from '@bgd-labs/icons-react'
import {
  type KeyboardEvent as ReactKeyboardEvent,
  lazy,
  Suspense,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
} from 'react'
import type { Filter, Selection } from './App'
import {
  CHAINS_BY_ID,
  COUNTS,
  isAddressQuery,
  key,
  search,
  TYPES,
} from './catalog'
import { Footer } from './Footer'
import { GitHubCorner } from './GitHubCorner'
import { HeaderArt } from './HeaderArt'
import { addressModule } from './lazy-data'
import { CodeBlock } from './CodeBlock'
import { CONTRIBUTING_URL } from './links'
import { href } from './router'
import { ThemeToggle } from './ThemeToggle'
import { useInView } from './useInView'

const IconPanel = lazy(() =>
  import('./IconDetail').then((m) => ({ default: m.IconPanel })),
)

// The page column: the original width, widened for the panel on large screens.
const COLUMN = 'max-w-5xl lg:max-w-7xl'
// Height of the sticky search bar, which the docked panel sits under.
const BAR_HEIGHT = 'top-[53px] h-[calc(100dvh-53px)]'

// Columns are responsive (2 / 3 / 6), so infer the current count from the DOM:
// every card in the first row shares the first card's offsetTop.
function columnCount(cards: HTMLElement[]): number {
  if (cards.length < 2) return cards.length
  const top = cards[0].offsetTop
  let cols = 1
  while (cols < cards.length && cards[cols].offsetTop === top) cols++
  return cols
}

export default function Gallery({
  filter,
  onFilter,
  selection,
  twoPanel,
}: {
  filter: Filter
  onFilter: (f: Filter) => void
  /** The icon open in the side panel, if any. */
  selection: Selection | null
  /** Wide screen: dock a panel beside the grid. */
  twoPanel: boolean
}) {
  const query = useDeferredValue(filter.query)
  const icons = useMemo(() => search(query, filter.type), [query, filter.type])
  const addressMode = isAddressQuery(query)
  const inputRef = useRef<HTMLInputElement>(null)
  const gridRef = useRef<HTMLUListElement>(null)
  const panelRef = useRef<HTMLElement>(null)
  const selectedKey = selection
    ? (() => {
        const meta = getTypedMeta(selection.type as IconType, selection.id)
        return meta ? key(meta) : null
      })()
    : null

  // A new selection opens the panel at its top, and brings its card into view
  // when it came from elsewhere (a deep link or an address match).
  useEffect(() => {
    panelRef.current?.scrollTo({ top: 0 })
    const card = gridRef.current?.querySelector<HTMLElement>(
      'a[data-card][aria-current="true"]',
    )
    if (!card) return
    const r = card.getBoundingClientRect()
    if (r.top < 53 || r.bottom > window.innerHeight)
      card.scrollIntoView({ block: 'center' })
  }, [selectedKey])

  const cards = () => [
    ...(gridRef.current?.querySelectorAll<HTMLAnchorElement>('a[data-card]') ??
      []),
  ]
  const focusCard = (index: number) => {
    const all = cards()
    all[Math.max(0, Math.min(index, all.length - 1))]?.focus()
  }

  // Arrow keys move focus across the grid; Enter follows the focused card.
  // ArrowUp from the first row hands focus back to search.
  const onGridKeyDown = (event: ReactKeyboardEvent<HTMLUListElement>) => {
    const all = cards()
    const current = all.indexOf(document.activeElement as HTMLAnchorElement)
    if (current === -1) return
    const cols = columnCount(all)
    let next: number
    switch (event.key) {
      case 'ArrowRight':
        next = current + 1
        break
      case 'ArrowLeft':
        next = current - 1
        break
      case 'ArrowDown':
        next = current + cols
        break
      case 'ArrowUp':
        if (current < cols) {
          event.preventDefault()
          inputRef.current?.focus()
          return
        }
        next = current - cols
        break
      default:
        return
    }
    event.preventDefault()
    focusCard(next)
  }

  // `/` or ⌘K focuses search; Esc blurs it.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const typing =
        !!target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      if (
        (event.key === '/' && !typing) ||
        ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k')
      ) {
        event.preventDefault()
        inputRef.current?.focus()
        inputRef.current?.select()
      } else if (
        event.key === 'Escape' &&
        document.activeElement === inputRef.current
      ) {
        inputRef.current?.blur()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <main className="flex min-h-screen flex-col">
      <div
        className={`relative mx-auto w-full ${COLUMN} border-x border-rule bg-paper px-5 pb-8 pt-16 sm:px-7 sm:pb-12`}
      >
        <GitHubCorner />
        <nav className="absolute left-5 top-6 z-10 sm:left-7 flex items-center gap-4 text-sm font-medium">
          <a
            href={href({ name: 'docs' })}
            className="text-ink-4 transition-colors hover:text-ink"
          >
            Docs
          </a>
          <a
            href={`${CONTRIBUTING_URL}#adding-an-icon`}
            target="_blank"
            rel="noreferrer"
            className="text-ink-4 transition-colors hover:text-ink"
          >
            Contribute
          </a>
          <ThemeToggle />
        </nav>
        <HeaderArt
          aria-hidden
          className="header-art mx-auto h-auto w-full -translate-x-1 sm:w-4/5 sm:-translate-x-1.5 lg:max-w-[960px]"
        />
      </div>

      <div className="sticky top-0 z-20 border-y border-rule transition-colors duration-200 has-[input:focus]:border-rule-2">
        <div
          className={`mx-auto flex ${COLUMN} flex-wrap items-center border-x border-rule bg-paper sm:flex-nowrap`}
        >
          <input
            ref={inputRef}
            type="search"
            aria-label="Search icons"
            placeholder={`Search ${COUNTS.all} icons or paste an address`}
            value={filter.query}
            onChange={(e) => onFilter({ ...filter, query: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault()
                focusCard(0)
              }
            }}
            autoComplete="off"
            spellCheck={false}
            className="min-w-0 grow bg-transparent px-6 py-4 text-sm placeholder:text-ink-4 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          {!filter.query && (
            <kbd
              aria-hidden
              className="pointer-events-none mr-2 hidden select-none rounded border border-rule-2 px-1.5 font-mono text-[11px] leading-5 text-ink-4 sm:block"
            >
              /
            </kbd>
          )}
          <div
            role="tablist"
            aria-label="Icon type"
            className="flex w-full items-center border-t border-rule px-3 py-2 sm:w-auto sm:self-stretch sm:border-t-0 sm:py-0 sm:pr-4"
          >
            {TYPES.map((t) => {
              const active = filter.type === t.key
              return (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onFilter({ ...filter, type: t.key })}
                  className={`px-3 text-sm font-medium transition-[color,scale] active:scale-[0.96] ${
                    active ? 'text-ink' : 'text-ink-4 hover:text-ink-3'
                  }`}
                >
                  {t.label}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      <div
        className={`mx-auto w-full ${COLUMN} grow border-x border-rule bg-paper ${twoPanel ? 'grid grid-cols-[minmax(0,1fr)_28rem] items-start' : ''}`}
      >
        <div className="min-w-0 overflow-hidden">
          {addressMode && <AddressMatches query={query.trim()} />}
          {icons.length === 0 ? (
            !addressMode && (
              <div className="flex flex-col items-center gap-2 px-6 py-20 text-center text-sm text-ink-4">
                <p>
                  No icons match <span className="text-ink-2">“{query}”</span>.
                </p>
                <p>
                  Try a ticker (USDC), a chain id (8453), an alias (USDC.e) or a
                  token address.
                </p>
              </div>
            )
          ) : (
            <ul
              ref={gridRef}
              onKeyDown={onGridKeyDown}
              aria-label="Icons"
              className="-mb-px -mr-px grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 [&>li]:border-b [&>li]:border-r [&>li]:border-rule"
            >
              {icons.map((meta) => (
                <IconCard
                  key={key(meta)}
                  meta={meta}
                  selected={key(meta) === selectedKey}
                />
              ))}
            </ul>
          )}
        </div>
        {twoPanel && (
          <aside
            ref={panelRef}
            aria-label={selection ? 'Icon details' : 'Getting started'}
            className={`@container sticky ${BAR_HEIGHT} overflow-y-auto overscroll-contain border-l border-rule bg-paper`}
          >
            {selection ? (
              <Suspense fallback={null}>
                <IconPanel type={selection.type} id={selection.id} />
              </Suspense>
            ) : (
              <PanelIntro />
            )}
          </aside>
        )}
      </div>
      <Footer width={COLUMN} />
    </main>
  )
}

function IconCard({ meta, selected }: { meta: IconMeta; selected: boolean }) {
  // Defer the icon (and its lazy chunk) until the card nears the viewport.
  // Space is reserved either way, so nothing shifts when the glyph lands.
  const [ref, inView] = useInView<HTMLLIElement>()
  const title = meta.symbol ? `${meta.name} (${meta.symbol})` : meta.name

  return (
    <li ref={ref}>
      <a
        href={href({ name: 'icon', type: meta.type, id: meta.id })}
        title={title}
        aria-label={`${title}, ${meta.type}`}
        data-card
        aria-current={selected || undefined}
        className={`group flex aspect-square flex-col items-center py-7 outline-none transition-[scale,background-color] active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-rule-2 ${
          selected ? 'bg-paper-3' : 'bg-paper'
        }`}
      >
        <span className="my-auto transition-transform duration-200 group-hover:scale-110 group-focus-visible:scale-110">
          {inView ? (
            <Icon value={meta.id} type={meta.type} size={48} aria-hidden />
          ) : (
            <span className="block size-12" />
          )}
        </span>
        <span
          className={`max-w-full truncate px-3 text-sm font-medium group-hover:text-ink-2 group-focus-visible:text-ink-2 ${
            selected ? 'text-ink' : 'text-ink-4'
          }`}
        >
          {meta.symbol ?? meta.name}
        </span>
      </a>
    </li>
  )
}

/** A pasted 0x address resolves through the CDN's address book. */
function AddressMatches({ query }: { query: string }) {
  const mod = addressModule.useModule()
  if (!mod) {
    return (
      <p
        className="border-b border-rule px-6 py-4 text-sm text-ink-4"
        role="status"
      >
        Loading address book…
      </p>
    )
  }
  const hits = mod.findByAddress(query)
  return (
    <section aria-label="Address matches" className="border-b border-rule">
      <h2 className="px-6 pb-2 pt-5 text-xs font-medium text-ink-4">
        {hits.length
          ? `${hits.length} address${hits.length > 1 ? 'es' : ''} match`
          : 'No token at this address'}{' '}
        out of {mod.ADDRESS_COUNT.toLocaleString('en')} known addresses
      </h2>
      <ul>
        {hits.map((h) => {
          const token = getTypedMeta('token', h.id)
          if (!token) return null
          const chain = CHAINS_BY_ID.get(h.chainId)
          return (
            <li key={`${h.chainId}:${h.address}`}>
              <a
                href={href({ name: 'icon', type: 'token', id: h.id })}
                className="flex items-center gap-4 px-6 py-3 transition-colors hover:bg-paper-2"
              >
                <Icon
                  value={h.id}
                  type="token"
                  size={28}
                  className="shrink-0"
                />
                <span className="min-w-0 grow">
                  <span className="block text-sm font-medium text-ink">
                    {token.symbol}
                    <span className="ml-2 font-normal text-ink-4">
                      {token.name}
                    </span>
                  </span>
                  <span className="block truncate font-mono text-xs text-ink-3">
                    <mark className="bg-paper-3 text-ink">
                      {h.address.slice(0, query.length)}
                    </mark>
                    {h.address.slice(query.length)}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-1.5 text-xs text-ink-3">
                  <Icon value={h.chainId} type="chain" size={16} />
                  <span className="hidden sm:inline">
                    {chain?.name ?? `Chain ${h.chainId}`}
                  </span>
                </span>
              </a>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

const INSTALL = 'pnpm add @bgd-labs/icons-react'
const QUICK = `import { Icon } from '@bgd-labs/icons-react'

<Icon value="USDC" type="token" />
<Icon value={8453} type="chain" mono />`

/** The docked panel before any icon is picked. */
function PanelIntro() {
  return (
    <div className="flex flex-col gap-8 p-7">
      <div className="flex flex-col gap-2">
        <h2 className="text-2xl font-semibold text-ink">Pick an icon</h2>
        <p className="text-sm leading-relaxed text-ink-3">
          Select any of the {COUNTS.all} icons to see it at every size, copy its
          JSX or SVG, grab CDN links and, for tokens, every known address.
        </p>
      </div>
      <dl className="grid grid-cols-3 border border-rule">
        {TYPES.filter((t) => t.key !== 'all').map((t, i) => (
          <div
            key={t.key}
            className={`flex flex-col gap-1 px-4 py-3 ${i > 0 ? 'border-l border-rule' : ''}`}
          >
            <dt className="text-xs font-medium text-ink-4">{t.label}</dt>
            <dd className="nums text-xl font-semibold text-ink">
              {COUNTS[t.key]}
            </dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-col gap-2">
        <p className="text-xs font-medium text-ink-4">Install</p>
        <CodeBlock copyText={INSTALL}>{INSTALL}</CodeBlock>
        <p className="mt-3 text-xs font-medium text-ink-4">
          Any id, symbol, chain id or alias
        </p>
        <CodeBlock copyText={QUICK}>{QUICK}</CodeBlock>
      </div>
      <p className="text-sm text-ink-4">
        More in the{' '}
        <a
          href={href({ name: 'docs' })}
          className="font-medium text-ink underline decoration-rule-2 underline-offset-[3px] hover:decoration-ink"
        >
          docs
        </a>
        . Use{' '}
        <kbd className="rounded border border-rule-2 px-1 font-mono text-[11px] text-ink-3">
          /
        </kbd>{' '}
        to search and the arrow keys to move through the grid.
      </p>
    </div>
  )
}
