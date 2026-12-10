import type { CdnUrlOptions } from '@bgd-labs/icons/cdn'
import type { IconMeta, IconType } from '@bgd-labs/icons'
import { getAliases, getTypedMeta } from '@bgd-labs/icons'
import {
  brandIconUrl,
  chainIconUrl,
  symbolIconUrl,
  tokenIconUrl,
} from '@bgd-labs/icons/cdn'
import { Icon } from '@bgd-labs/icons-react'
import { type MouseEvent, type ReactNode, useRef, useState } from 'react'
import type { AddressRecord } from './addresses'
import { BackBar } from './BackBar'
import { CHAINS_BY_ID } from './catalog'
import { CodeBlock, InlineCode } from './CodeBlock'
import { componentName } from './component-name'
import { CopyButton } from './CopyButton'
import { downloadPng, downloadSvg } from './download'
import { Footer } from './Footer'
import { addressModule, svgModule } from './lazy-data'
import { useTheme } from './theme'
import { href } from './router'

const btnBase =
  'text-sm font-medium px-4 py-2 transition-[color,border-color,background-color,scale] ' +
  'active:scale-[0.96] disabled:opacity-40 disabled:pointer-events-none'
// Secondary: outline. Primary: filled, the one obvious entry point in the row.
const btnSecondary = `${btnBase} border border-rule-2 text-ink-2 hover:border-ink-3 hover:text-ink`
const btnPrimary = `${btnBase} border border-ink bg-ink text-paper hover:opacity-85`
const iconBtn =
  'shrink-0 px-2 py-1 text-xs font-medium text-ink-4 transition-colors hover:text-ink'

// Preview backdrops. The mono glyph is `currentColor`, so each surface also
// sets a foreground; that is what shows the point of the mono variant. These
// are fixed colours, not theme tokens, so "Light" stays light in dark mode.
type Surface = 'light' | 'dark' | 'brand'
const SURFACE_STYLE: Record<Exclude<Surface, 'brand'>, string> = {
  light: 'bg-white text-gray-900',
  dark: 'bg-gray-900 text-gray-100',
}
const SIZES = [16, 24, 32, 48]

export default function IconDetail({ type, id }: { type: string; id: string }) {
  const meta = getTypedMeta(type as IconType, id)
  if (!meta) {
    return (
      <Page>
        <div className="mx-auto flex w-full max-w-5xl grow items-center justify-center border-x border-rule bg-paper py-20 text-sm text-ink-4">
          <Missing type={type} id={id} />
        </div>
      </Page>
    )
  }
  return (
    <Page key={`${meta.type}:${meta.id}`}>
      <div className="border-b border-rule">
        <div className="@container mx-auto max-w-5xl border-x border-rule bg-paper">
          <Hero meta={meta} />
        </div>
      </div>
      <div className="flex grow flex-col">
        <div className="mx-auto flex w-full max-w-5xl grow flex-col border-x border-rule bg-paper-2 p-7">
          <Body meta={meta} />
        </div>
      </div>
    </Page>
  )
}

/**
 * The same icon view, docked beside the grid on a wide screen. The caller
 * scrolls it; the close link goes back to the bare grid.
 */
export function IconPanel({ type, id }: { type: string; id: string }) {
  const meta = getTypedMeta(type as IconType, id)
  return (
    <div className="@container flex min-h-full flex-col">
      <div className="flex items-center justify-between border-b border-rule bg-paper pl-7 pr-3">
        <span className="truncate py-3 text-sm font-medium text-ink-4">
          {meta ? `${meta.type} · ${meta.id}` : 'Not found'}
        </span>
        <a
          href={href({ name: 'gallery' })}
          aria-label="Close"
          title="Close (Esc)"
          className="flex size-8 shrink-0 items-center justify-center text-ink-4 transition-[color,scale] hover:text-ink active:scale-[0.9]"
        >
          <span aria-hidden className="text-lg leading-none">
            ×
          </span>
        </a>
      </div>
      {meta ? (
        <div key={`${meta.type}:${meta.id}`} className="flex grow flex-col">
          <div className="border-b border-rule bg-paper">
            <Hero meta={meta} />
          </div>
          <div className="flex grow flex-col bg-paper-2 p-7">
            <Body meta={meta} />
          </div>
        </div>
      ) : (
        <div className="flex grow items-center justify-center px-7 py-20 text-center text-sm text-ink-4">
          <Missing type={type} id={id} />
        </div>
      )}
    </div>
  )
}

function Missing({ type, id }: { type: string; id: string }) {
  return (
    <p>
      No <InlineCode>{type}</InlineCode> icon named{' '}
      <InlineCode>{id}</InlineCode>.
    </p>
  )
}

function Page({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col">
      <BackBar />
      <div className="flex grow flex-col border-t border-rule">{children}</div>
      <Footer />
    </main>
  )
}

/** Large glyph, size ramp and backdrop switch beside the metadata and actions. */
function Hero({ meta }: { meta: IconMeta }) {
  // The preview backdrop follows the page theme until one is picked.
  const { theme } = useTheme()
  const [picked, setSurface] = useState<Surface | null>(null)
  const surface: Surface = picked ?? theme
  const iconSurface = surface === 'dark' ? 'dark' : 'light'
  const svgs = svgModule.useModule()

  const t = meta.type
  const full = svgs?.getTypedSvg(t, meta.id, 'full') ?? null
  const mono = svgs?.getTypedSvg(t, meta.id, 'mono') ?? null

  // Playful: the mono glyph is currentColor, so recolour it as the pointer
  // sweeps across it. Hue tracks horizontal position. The node is mutated
  // directly so mousemove doesn't re-render the page.
  const monoRef = useRef<HTMLDivElement>(null)
  const paintMono = (e: MouseEvent<HTMLDivElement>) => {
    const el = monoRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const x = Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1)
    el.style.color = `hsl(${Math.round(x * 360)} 60% 55%)`
  }
  const resetMono = () => {
    if (monoRef.current) monoRef.current.style.color = ''
  }

  const Comp = componentName(meta.id)
  const componentUsage = `import { ${Comp} } from '@bgd-labs/icons-react/${t}s'\n\n<${Comp} />\n<${Comp} mono />`
  const aliases = getAliases(t, meta.id)
  const surfaces: { key: Surface; label: string }[] = [
    { key: 'light', label: 'Light' },
    { key: 'dark', label: 'Dark' },
    ...(meta.brandColor ? [{ key: 'brand' as const, label: 'Brand' }] : []),
  ]

  return (
    <div className="grid @3xl:grid-cols-2">
      <div className="flex flex-col border-b border-rule @3xl:border-b-0 @3xl:border-r">
        <div
          className={`flex grow flex-col items-center justify-center gap-8 py-14 transition-colors duration-200 ${surface === 'brand' ? 'text-white' : SURFACE_STYLE[surface]}`}
          style={
            surface === 'brand' ? { background: meta.brandColor } : undefined
          }
        >
          <div className="flex items-center justify-center gap-10">
            <figure className="flex flex-col items-center gap-3">
              <Icon value={meta.id} type={t} size={72} surface={iconSurface} />
              <figcaption className="text-xs font-medium opacity-50">
                Full
              </figcaption>
            </figure>
            <figure className="flex flex-col items-center gap-3">
              <div
                ref={monoRef}
                onMouseMove={paintMono}
                onMouseLeave={resetMono}
                className="cursor-crosshair transition-colors duration-100 ease-out"
                title="Move across the glyph to recolour it"
              >
                <Icon value={meta.id} type={t} mono size={72} />
              </div>
              <figcaption className="text-xs font-medium opacity-50">
                Mono
              </figcaption>
            </figure>
          </div>

          {/* Size ramp: the glyph has to hold up small. */}
          <div className="flex items-end gap-6">
            {SIZES.map((s) => (
              <div key={s} className="flex flex-col items-center gap-2">
                <div className="flex h-12 items-center">
                  <Icon
                    value={meta.id}
                    type={t}
                    size={s}
                    surface={iconSurface}
                  />
                </div>
                <span className="nums text-[10px] font-medium opacity-50">
                  {s}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-center border-t border-rule py-4">
          <div
            className="inline-flex border border-rule-2"
            role="radiogroup"
            aria-label="Preview background"
          >
            {surfaces.map((s, i) => {
              const active = surface === s.key
              return (
                <button
                  key={s.key}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setSurface(s.key)}
                  className={`px-3 py-1.5 text-xs font-medium transition-colors ${
                    i > 0 ? 'border-l border-rule-2' : ''
                  } ${active ? 'bg-ink text-paper' : 'text-ink-3 hover:text-ink'}`}
                >
                  {s.label}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-6 p-7">
        <div>
          <h1 className="text-2xl font-semibold text-ink">{meta.name}</h1>
          <p className="text-sm font-medium capitalize text-ink-4">{t}</p>
        </div>

        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 text-sm">
          <Row label="id">
            <span className="font-mono">{meta.id}</span>
          </Row>
          {meta.symbol && <Row label="symbol">{meta.symbol}</Row>}
          {meta.chainId != null && (
            <Row label="chain id">
              <span className="nums">{meta.chainId}</span>
            </Row>
          )}
          {meta.brandColor && (
            <Row label="brand">
              <span className="flex items-center gap-2">
                <span
                  aria-hidden
                  className="inline-block size-4 rounded-sm border border-rule-2"
                  style={{ background: meta.brandColor }}
                />
                <span className="font-mono">{meta.brandColor}</span>
              </span>
            </Row>
          )}
          {aliases.length > 0 && (
            <Row label={aliases.length > 1 ? 'aliases' : 'alias'}>
              <span className="flex flex-wrap gap-1.5">
                {aliases.map((alias) => (
                  <code
                    key={alias}
                    title={`"${alias}" resolves to this icon`}
                    className="rounded bg-paper-3 px-1.5 py-0.5 font-mono text-xs text-ink-2"
                  >
                    {alias}
                  </code>
                ))}
              </span>
            </Row>
          )}
        </dl>

        <div className="flex flex-wrap gap-2">
          <CopyButton className={btnPrimary} text={componentUsage}>
            Copy JSX
          </CopyButton>
          <CopyButton
            className={btnSecondary}
            text={() => full}
            disabled={!full}
          >
            Copy SVG
          </CopyButton>
          <button
            type="button"
            className={btnSecondary}
            disabled={!full}
            onClick={() => full && downloadSvg(`${meta.id}_full.svg`, full)}
          >
            Download full
          </button>
          <button
            type="button"
            className={btnSecondary}
            disabled={!mono}
            onClick={() => mono && downloadSvg(`${meta.id}_mono.svg`, mono)}
          >
            Download mono
          </button>
          <button
            type="button"
            className={btnSecondary}
            disabled={!full}
            onClick={() => full && downloadPng(`${meta.id}.png`, full)}
          >
            Download PNG
          </button>
        </div>

        <CdnLinks meta={meta} />
      </div>
    </div>
  )
}

/** Usage snippets and, for a token, its addresses. */
function Body({ meta }: { meta: IconMeta }) {
  const addrMod = addressModule.useModule(meta.type === 'token')
  const addresses =
    meta.type === 'token' ? (addrMod?.addressesFor(meta.id) ?? []) : []
  return (
    <div className="flex flex-col gap-10">
      <Usage meta={meta} addresses={addresses} />
      {addresses.length > 0 && <Addresses addresses={addresses} />}
    </div>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="font-medium text-ink-4">{label}</dt>
      <dd className="min-w-0 text-ink-2">{children}</dd>
    </>
  )
}

function cdnUrl(meta: IconMeta, options?: CdnUrlOptions) {
  if (meta.type === 'chain')
    return chainIconUrl(meta.chainId ?? meta.id, options)
  if (meta.type === 'brand') return brandIconUrl(meta.id, options)
  return symbolIconUrl(meta.id, options)
}

/** The static files for this icon on the CDN, no JavaScript needed. */
function CdnLinks({ meta }: { meta: IconMeta }) {
  const rows = [
    { label: 'SVG', url: cdnUrl(meta) },
    { label: 'Mono', url: cdnUrl(meta, { mono: true }) },
    { label: 'PNG', url: cdnUrl(meta, { format: 'png' }) },
  ].filter((r): r is { label: string; url: string } => !!r.url)

  return (
    <div>
      <h2 className="mb-2 text-sm font-medium text-ink-4">CDN</h2>
      <ul className="border border-rule">
        {rows.map((r) => (
          <li
            key={r.label}
            className="flex items-center gap-3 border-b border-rule py-1.5 pl-3 pr-1 last:border-b-0"
          >
            <span className="w-9 shrink-0 text-xs font-medium text-ink-4">
              {r.label}
            </span>
            <a
              href={r.url}
              target="_blank"
              rel="noreferrer"
              className="min-w-0 grow truncate font-mono text-xs text-ink-2 hover:text-ink hover:underline"
              title={r.url}
            >
              {r.url.replace(/^https:\/\//, '')}
            </a>
            <CopyButton
              text={r.url}
              className={iconBtn}
              aria-label={`Copy ${r.label} URL`}
            >
              Copy
            </CopyButton>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Section({
  title,
  note,
  children,
}: {
  title: string
  note?: ReactNode
  children: ReactNode
}) {
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold text-ink">{title}</h2>
        {note && <p className="text-xs text-ink-4">{note}</p>}
      </div>
      {children}
    </section>
  )
}

function Label({ children }: { children: ReactNode }) {
  return (
    <p className="mb-1.5 mt-5 text-xs font-medium text-ink-4 first:mt-0">
      {children}
    </p>
  )
}

function Usage({
  meta,
  addresses,
}: {
  meta: IconMeta
  addresses: AddressRecord[]
}) {
  const t = meta.type
  const Comp = componentName(meta.id)
  const value =
    t === 'chain' && meta.chainId != null ? `{${meta.chainId}}` : `"${meta.id}"`
  const plain = addresses[0]
  const imgUrl =
    (plain && tokenIconUrl(plain.chainId, plain.address)) ?? cdnUrl(meta)

  const component = `import { ${Comp} } from '@bgd-labs/icons-react/${t}s'\n\n<${Comp} />\n<${Comp} mono />`
  const dynamic = `import { Icon } from '@bgd-labs/icons-react'\n\n<Icon value=${value} type="${t}" />\n<Icon value=${value} type="${t}" mono />`
  const raw = `import { getSvg } from '@bgd-labs/icons/svg'\n\ngetSvg('${meta.id}', 'full') // → '<svg viewBox="0 0 32 32" …>' | null`
  const img = `<img\n  src="${imgUrl}"\n  alt="${meta.symbol ?? meta.name}" width="32" height="32"\n/>`

  return (
    <Section title="Usage">
      <Label>Per-icon component, tree-shakeable</Label>
      <CodeBlock copyText={component}>{component}</CodeBlock>
      <Label>Dynamic, resolves an id, symbol, chain id or alias</Label>
      <CodeBlock copyText={dynamic}>{dynamic}</CodeBlock>
      <Label>Without React</Label>
      <CodeBlock copyText={raw}>{raw}</CodeBlock>
      <Label>
        From the CDN
        {plain &&
          `, by chain id and address (${CHAINS_BY_ID.get(plain.chainId)?.name ?? plain.chainId})`}
      </Label>
      <CodeBlock copyText={img}>{img}</CodeBlock>
    </Section>
  )
}

function Addresses({ addresses }: { addresses: AddressRecord[] }) {
  const groups = new Map<number, AddressRecord[]>()
  for (const a of addresses) {
    const list = groups.get(a.chainId) ?? []
    list.push(a)
    groups.set(a.chainId, list)
  }

  return (
    <Section
      title="Addresses"
      note={`${addresses.length} on ${groups.size} chain${groups.size > 1 ? 's' : ''}`}
    >
      <div className="border-l border-r border-t border-rule bg-paper">
        {[...groups].map(([chainId, list]) => (
          <div key={chainId}>
            <div className="flex items-center gap-2.5 border-b border-rule bg-paper-2 px-4 py-2">
              <Icon value={chainId} type="chain" size={16} />
              <span className="text-sm font-medium text-ink">
                {CHAINS_BY_ID.get(chainId)?.name ?? `Chain ${chainId}`}
              </span>
              <span className="nums ml-auto text-xs text-ink-4">{chainId}</span>
            </div>
            <ul>
              {list.map((a) => {
                const url = tokenIconUrl(chainId, a.address)
                return (
                  <li
                    key={a.address}
                    className="flex items-center gap-3 border-b border-rule py-2 pl-4 pr-2"
                  >
                    <span
                      className="min-w-0 grow truncate font-mono text-xs text-ink-3"
                      title={a.address}
                    >
                      {a.address}
                    </span>
                    <CopyButton
                      text={a.address}
                      className={iconBtn}
                      aria-label={`Copy address ${a.address}`}
                    >
                      Copy
                    </CopyButton>
                    {url && (
                      <a
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className={iconBtn}
                        aria-label={`Open the CDN SVG for ${a.address}`}
                      >
                        CDN ↗
                      </a>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>
    </Section>
  )
}
