import type { IconMeta, IconType } from '@bgd-labs/icons'
import { getTypedMeta } from '@bgd-labs/icons'
import { Icon } from '@bgd-labs/icons-react'
import { FrameWrapper } from '@bgd-labs/icons-react/frames'
import {
  type KeyboardEvent as ReactKeyboardEvent,
  lazy,
  memo,
  Suspense,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { Density, ViewState } from './App'
import { CHAINS_BY_ID, COUNTS, isAddressQuery, key, search } from './catalog'
import { Footer } from './Footer'
import { COLUMN, GUTTER } from './layout'
import { addressModule } from './lazy-data'
import { href, navigate, type Route } from './router'
import { useInView } from './useInView'

const Inspector = lazy(() => import('./Inspector'))

const CELL: Record<Density, { min: number; icon: number; label: boolean }> = {
  compact: { min: 84, icon: 32, label: false },
  regular: { min: 128, icon: 48, label: true },
  large: { min: 176, icon: 64, label: true },
}

// The grid is `auto-fill`, so infer the column count from layout: every cell in
// the first row shares the first cell's offsetTop.
function columnCount(cells: HTMLElement[]): number {
  if (cells.length < 2) return cells.length
  const top = cells[0].offsetTop
  let cols = 1
  while (cols < cells.length && cells[cols].offsetTop === top) cols++
  return cols
}

export default function Gallery({
  view,
  update,
  route,
  onExitTop,
}: {
  view: ViewState
  update: (p: Partial<ViewState>) => void
  route: Route
  onExitTop: () => void
}) {
  const query = useDeferredValue(view.query)
  const icons = useMemo(() => search(query, view.type), [query, view.type])
  const gridRef = useRef<HTMLUListElement>(null)

  const selected =
    route.name === 'icon'
      ? getTypedMeta(route.type as IconType, route.id)
      : null
  const selectedKey = selected ? key(selected) : null
  const addressMode = isAddressQuery(query)

  // A new query or type filter starts the results from the top.
  useEffect(() => {
    if (window.scrollY > 0) window.scrollTo({ top: 0 })
  }, [query, view.type])
  const missing = route.name === 'icon' && !selected

  // Phone sheet: keep it mounted for its exit so it leaves the way it came,
  // showing the icon it closed on rather than flashing the overview.
  const open = route.name === 'icon'
  const lastSelected = useRef(selected)
  useEffect(() => {
    if (selected) lastSelected.current = selected
  })
  const [closing, setClosing] = useState(false)
  const wasOpen = useRef(open)
  useEffect(() => {
    const closed = wasOpen.current && !open
    wasOpen.current = open
    if (
      !closed ||
      !window.matchMedia(
        '(max-width: 1023px) and (prefers-reduced-motion: no-preference)',
      ).matches
    )
      return
    setClosing(true)
    const t = window.setTimeout(() => setClosing(false), 220)
    return () => {
      window.clearTimeout(t)
      setClosing(false)
    }
  }, [open])

  // On small screens the inspector is a modal sheet: focus moves into it,
  // everything behind goes inert, and closing hands focus back to the cell.
  const asideRef = useRef<HTMLElement>(null)
  useEffect(() => {
    const aside = asideRef.current
    if (!open || !aside || !window.matchMedia('(max-width: 1023px)').matches)
      return
    const from = document.activeElement as HTMLElement | null
    const behind: Element[] = []
    for (
      let el: Element = aside;
      el.parentElement && el !== document.body;
      el = el.parentElement
    )
      for (const sib of Array.from(el.parentElement.children))
        if (sib !== el && !sib.hasAttribute('inert')) {
          sib.setAttribute('inert', '')
          behind.push(sib)
        }
    aside.focus({ preventScroll: true })
    return () => {
      for (const el of behind) el.removeAttribute('inert')
      from?.focus({ preventScroll: true })
    }
  }, [open])

  // Lock page scroll behind the full-screen inspector on small screens.
  useEffect(() => {
    if (route.name !== 'icon') return
    const mq = window.matchMedia('(max-width: 1023px)')
    if (!mq.matches) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [route.name])

  // Arrow keys move focus across the grid and the selection follows it, so
  // the inspector becomes a live preview while you browse. The history entry
  // is replaced, not pushed, so Back still leaves the page in one step.
  const onGridKeyDown = (event: ReactKeyboardEvent<HTMLUListElement>) => {
    const cells = [
      ...(gridRef.current?.querySelectorAll<HTMLElement>('[data-cell]') ?? []),
    ]
    const current = cells.indexOf(document.activeElement as HTMLElement)
    if (current === -1) return
    const cols = columnCount(cells)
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
          onExitTop()
          return
        }
        next = current - cols
        break
      case 'Home':
        next = 0
        break
      case 'End':
        next = cells.length - 1
        break
      default:
        return
    }
    event.preventDefault()
    const target = cells[Math.max(0, Math.min(next, cells.length - 1))]
    target?.focus()
    const meta = icons[cells.indexOf(target)]
    if (meta && window.matchMedia('(min-width: 1024px)').matches) {
      navigate(
        { name: 'icon', type: meta.type, id: meta.id },
        { replace: true, instant: true },
      )
    }
  }

  const cell = CELL[view.density]

  return (
    <div className="flex grow flex-col">
      <div
        className={`${COLUMN} grid grow border-rule bg-paper lg:grid-cols-[minmax(0,1fr)_minmax(420px,34vw)] xl:grid-cols-[minmax(0,1fr)_480px]`}
      >
        <main className="flex min-w-0 flex-col overflow-x-clip lg:min-h-[calc(100dvh-118px)]">
          {addressMode && (
            <AddressMatches query={query.trim()} mono={view.mono} />
          )}

          <div
            className={`${GUTTER} flex items-baseline justify-between pb-5 pt-7 ${addressMode && icons.length === 0 ? 'hidden' : ''}`}
          >
            <p className="nums text-[13px] text-ink-3" aria-live="polite">
              {icons.length === COUNTS[view.type]
                ? `${icons.length} ${view.type === 'all' ? 'icons' : `${view.type}s`}`
                : `${icons.length} of ${COUNTS[view.type]} ${view.type === 'all' ? 'icons' : `${view.type}s`}`}
              {query && ` · “${query}”`}
            </p>
            <p className="hidden items-center gap-5 text-[12px] text-ink-3 md:flex">
              <span>
                <Kbd>← ↑ ↓ →</Kbd> browse
              </span>
              <span>
                <Kbd>M</Kbd> mono
              </span>
            </p>
          </div>

          {icons.length === 0 ? (
            !addressMode && (
              <EmptyState
                query={query}
                type={view.type}
                onReset={() => update({ query: '', type: 'all' })}
              />
            )
          ) : (
            <ul
              ref={gridRef}
              onKeyDown={onGridKeyDown}
              aria-label="Icons"
              className="-mr-px grid border-t border-rule [&>li]:border-b [&>li]:border-r [&>li]:border-rule"
              style={{
                gridTemplateColumns: `repeat(auto-fill, minmax(${cell.min}px, 1fr))`,
              }}
            >
              {icons.map((meta) => (
                <Cell
                  key={key(meta)}
                  meta={meta}
                  mono={view.mono}
                  size={cell.icon}
                  label={cell.label}
                  selected={key(meta) === selectedKey}
                />
              ))}
            </ul>
          )}
        </main>

        <aside
          ref={asideRef}
          tabIndex={-1}
          aria-label="Inspector"
          className={`${
            open
              ? 'sheet-in fixed inset-0 z-40 flex'
              : closing
                ? 'sheet-out pointer-events-none fixed inset-0 z-40 flex'
                : 'hidden'
          } flex-col bg-paper outline-none lg:sticky lg:top-[118px] lg:z-auto lg:flex lg:h-[calc(100dvh-118px)] lg:border-l lg:border-rule`}
        >
          <Suspense fallback={<div className="grow bg-paper" />}>
            <Inspector
              meta={open ? selected : closing ? lastSelected.current : null}
              missing={
                missing ? (route as Extract<Route, { name: 'icon' }>) : null
              }
              view={view}
              update={update}
            />
          </Suspense>
        </aside>
      </div>
      <Footer />
    </div>
  )
}

const Cell = memo(function Cell({
  meta,
  mono,
  size,
  label,
  selected,
}: {
  meta: IconMeta
  mono: boolean
  size: number
  label: boolean
  selected: boolean
}) {
  // Defer each icon (and its lazy chunk) until the cell nears the viewport;
  // the space is reserved either way, so nothing shifts when it lands.
  const [ref, inView] = useInView<HTMLLIElement>()
  const title = meta.symbol ? `${meta.name} (${meta.symbol})` : meta.name
  const selectedRef = useRef<HTMLAnchorElement>(null)

  useEffect(() => {
    if (selected) selectedRef.current?.scrollIntoView({ block: 'nearest' })
  }, [selected])

  return (
    <li ref={ref} className="min-w-0">
      <a
        ref={selectedRef}
        href={href({ name: 'icon', type: meta.type, id: meta.id })}
        data-cell
        aria-selected={selected}
        aria-label={`${title}, ${meta.type}`}
        title={title}
        className="cell group flex aspect-square flex-col items-center justify-center gap-4 text-ink outline-none transition-[background-color] duration-150 active:bg-paper-3"
      >
        <span
          className="grid place-items-center transition-transform duration-150 ease-out group-hover:scale-110 group-focus-visible:scale-110"
          style={{ width: size, height: size }}
        >
          {inView && (
            <Icon
              value={meta.id}
              type={meta.type}
              mono={mono}
              size={size}
              aria-hidden
            />
          )}
        </span>
        {label && (
          <span className="max-w-full truncate px-4 text-[12.5px] font-medium leading-none tracking-[0.005em] text-ink-3 transition-colors group-hover:text-ink group-aria-selected:text-ink">
            {meta.symbol ?? meta.name}
          </span>
        )}
      </a>
    </li>
  )
})

function EmptyState({
  query,
  type,
  onReset,
}: {
  query: string
  type: IconType | 'all'
  onReset: () => void
}) {
  return (
    <div className="mx-5 mb-10 grid place-items-center border border-dashed border-rule-2 px-6 py-20 text-center sm:mx-8">
      <div className="max-w-sm">
        <p className="text-[17px] font-semibold tracking-[-0.01em] text-ink">
          No {type === 'all' ? 'icon' : type} matches “{query}”
        </p>
        <p className="mt-3 text-[14px] leading-relaxed text-ink-2">
          Try a ticker (USDC), a chain id (8453), an alias (USDC.e) or paste a
          token address.
        </p>
        <button
          type="button"
          onClick={onReset}
          className="mt-6 h-10 border border-rule-2 px-4 text-[14px] text-ink transition-[border-color,scale] duration-150 ease-out hover:border-ink active:scale-[0.97]"
        >
          Clear search
        </button>
      </div>
    </div>
  )
}

/** A pasted 0x address resolves through the CDN's address book. */
function AddressMatches({ query, mono }: { query: string; mono: boolean }) {
  const mod = addressModule.useModule()
  if (!mod) {
    return (
      <div
        className={`${GUTTER} pt-7 font-mono text-xs text-ink-3`}
        role="status"
      >
        Loading address book…
      </div>
    )
  }
  const hits = mod.findByAddress(query)
  return (
    <section className={`${GUTTER} panel-in pt-7`} aria-label="Address matches">
      <h2 className="mb-3 text-[13px] text-ink-3">
        {hits.length
          ? `${hits.length} address${hits.length > 1 ? 'es' : ''} match`
          : 'No token at this address'}
        <span>
          , out of {mod.ADDRESS_COUNT.toLocaleString('en')} known addresses
        </span>
      </h2>
      {hits.length > 0 && (
        <ul className="border border-rule bg-paper-2">
          {hits.map((h) => {
            const token = getTypedMeta('token', h.id)
            const chain = CHAINS_BY_ID.get(h.chainId)
            if (!token) return null
            return (
              <li
                key={`${h.chainId}:${h.address}`}
                className="border-b border-rule last:border-b-0"
              >
                <a
                  href={href({ name: 'icon', type: 'token', id: h.id })}
                  className="flex items-center gap-4 px-4 py-3 transition-colors hover:bg-paper-3"
                >
                  {h.frame ? (
                    <FrameWrapper frame={h.frame} size={28} mono={mono}>
                      <Icon value={h.id} type="token" mono={mono} />
                    </FrameWrapper>
                  ) : (
                    <Icon value={h.id} type="token" size={28} mono={mono} />
                  )}
                  <span className="min-w-0 grow">
                    <span className="block text-sm font-medium text-ink">
                      {h.frame ? `${h.frame}${token.symbol}` : token.symbol}
                      <span className="ml-2 font-normal text-ink-3">
                        {token.name}
                      </span>
                    </span>
                    <span className="block truncate font-mono text-xs text-ink-2">
                      <mark className="bg-accent-wash text-ink">
                        {h.address.slice(0, query.length)}
                      </mark>
                      {h.address.slice(query.length)}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5 text-xs text-ink-2">
                    <Icon
                      value={h.chainId}
                      type="chain"
                      size={16}
                      mono={mono}
                    />
                    <span className="hidden sm:inline">
                      {chain?.name ?? `Chain ${h.chainId}`}
                    </span>
                    <span className="nums font-mono text-ink-3 sm:hidden">
                      {h.chainId}
                    </span>
                  </span>
                </a>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

function Kbd({ children }: { children: string }) {
  return (
    <kbd className="mr-1.5 border border-rule-2 bg-paper px-1.5 font-mono text-[10.5px] leading-[18px] text-ink-2 shadow-[0_1px_0_var(--rule-2)]">
      {children}
    </kbd>
  )
}
