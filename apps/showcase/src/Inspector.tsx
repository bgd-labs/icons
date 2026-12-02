import type { IconMeta } from '@bgd-labs/icons'
import { getAliases } from '@bgd-labs/icons'
import {
  brandIconUrl,
  chainIconUrl,
  symbolIconUrl,
  tokenIconUrl,
} from '@bgd-labs/icons/cdn'
import { Icon } from '@bgd-labs/icons-react'
import { FrameWrapper } from '@bgd-labs/icons-react/frames'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { type ViewState, Segmented } from './App'
import { CHAINS_BY_ID, FRAMES } from './catalog'
import { MOD_KEY } from './platform'
import { CodeBlock, InlineCode } from './CodeBlock'
import { componentName } from './component-name'
import { CopyButton } from './CopyButton'
import { downloadPng, downloadSvg } from './download'
import { HeaderArt } from './HeaderArt'
import { addressModule, svgModule } from './lazy-data'
import type { AddressRecord } from './addresses'
import { navigate, type Route } from './router'
import { Stage, type Surface } from './Stage'
import {
  ArrowGlyph,
  CheckGlyph,
  CloseGlyph,
  CopyGlyph,
  DownloadGlyph,
  ExternalGlyph,
} from './ui-icons'

export default function Inspector({
  meta,
  missing,
  view,
  update,
}: {
  meta: IconMeta | null
  missing: Extract<Route, { name: 'icon' }> | null
  view: ViewState
  update: (p: Partial<ViewState>) => void
}) {
  const scroller = useRef<HTMLDivElement>(null)
  const id = meta ? `${meta.type}:${meta.id}` : null
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 })
  }, [id])

  return (
    <div
      ref={scroller}
      className="flex min-h-0 grow flex-col overflow-y-auto overscroll-contain [&>*]:shrink-0"
    >
      {missing ? (
        <Missing route={missing} />
      ) : meta ? (
        <Detail meta={meta} view={view} update={update} />
      ) : (
        <Overview />
      )}
    </div>
  )
}

function CloseBar({ label }: { label: ReactNode }) {
  return (
    <div className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b border-rule bg-paper pl-5 pr-2 sm:pl-8 sm:pr-4">
      <button
        type="button"
        onClick={() => navigate({ name: 'gallery' })}
        className="-ml-2 flex items-center gap-2 px-2 py-1.5 text-sm text-ink-2 transition-[color,background-color,scale] duration-150 ease-out active:scale-[0.97] hover:text-ink lg:hidden"
      >
        <ArrowGlyph /> All icons
      </button>
      <div className="hidden min-w-0 grow truncate font-mono text-[12px] tracking-[0.01em] text-ink-3 lg:block">
        {label}
      </div>
      <button
        type="button"
        onClick={() => navigate({ name: 'gallery' })}
        aria-label="Close inspector"
        title="Close (Esc)"
        className="ml-auto hidden size-10 place-items-center text-ink-3 transition-[color,background-color,scale] duration-150 ease-out active:scale-[0.97] hover:text-ink lg:grid"
      >
        <CloseGlyph />
      </button>
    </div>
  )
}

/* ───────────────────────────── detail ───────────────────────────── */

const SECTIONS = [
  { id: 'preview', label: 'Preview' },
  { id: 'spec', label: 'Spec' },
  { id: 'frames', label: 'Frames' },
  { id: 'code', label: 'Code' },
  { id: 'addresses', label: 'Addresses' },
] as const

function Detail({
  meta,
  view,
  update,
}: {
  meta: IconMeta
  view: ViewState
  update: (p: Partial<ViewState>) => void
}) {
  const [surface, setSurface] = useState<Surface>('paper')
  const svgMod = svgModule.useModule()
  const addrMod = addressModule.useModule(meta.type === 'token')
  const variant = view.mono ? 'mono' : 'full'
  const svg = svgMod?.getTypedSvg(meta.type, meta.id, variant) ?? null
  const addresses =
    meta.type === 'token' && addrMod ? addrMod.addressesFor(meta.id) : []

  useEffect(() => {
    if (surface === 'brand' && !meta.brandColor) setSurface('paper')
  }, [meta, surface])

  const Comp = componentName(meta.id)
  const sub = `${meta.type}s`
  const jsx = `import { ${Comp} } from '@bgd-labs/icons-react/${sub}'\n\n<${Comp}${view.mono ? ' mono' : ''} />`

  const sections = SECTIONS.filter(
    (s) =>
      (s.id !== 'frames' || meta.type === 'token') &&
      (s.id !== 'addresses' || addresses.length > 0),
  )
  const [navRef, active] = useScrollSpy(sections.map((s) => s.id))

  return (
    <>
      <CloseBar label={`${meta.type}s / ${meta.id}`} />

      <div id="preview" className="scroll-mt-14">
        <div className="px-5 sm:px-8 pt-8">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 className="truncate text-[28px] font-semibold leading-[1.15] tracking-[-0.025em] text-ink">
                {meta.name}
              </h2>
              <p className="mt-2 text-[14px] text-ink-3">
                <span className="font-mono text-[13px] text-ink-2">
                  {meta.symbol ?? meta.id}
                </span>
                <span className="mx-2.5 text-rule-2">/</span>
                <span className="capitalize">{meta.type}</span>
                {meta.chainId != null && (
                  <>
                    <span className="mx-2.5 text-rule-2">/</span>
                    Chain ID <span className="nums">{meta.chainId}</span>
                  </>
                )}
              </p>
            </div>
          </div>
        </div>

        <div className="px-5 sm:px-8 pt-2">
          <Stage
            meta={meta}
            svg={svg}
            mono={view.mono}
            wire={view.wire}
            surface={surface}
          />
        </div>

        <div className="flex flex-wrap items-end gap-x-5 gap-y-4 px-5 pt-7 sm:px-8">
          <Control label="Colour">
            <Segmented
              label="Colouring"
              hint="M"
              value={variant}
              options={[
                { key: 'full', label: 'Full' },
                { key: 'mono', label: 'Mono' },
              ]}
              onChange={(k) => update({ mono: k === 'mono' })}
            />
          </Control>
          <Control label="Render">
            <Segmented
              label="Render"
              hint="W"
              value={view.wire ? 'wire' : 'solid'}
              options={[
                { key: 'solid', label: 'Solid' },
                { key: 'wire', label: 'Wire' },
              ]}
              onChange={(k) => update({ wire: k === 'wire' })}
            />
          </Control>
          <Control label="Background">
            <Segmented
              label="Background"
              value={surface}
              options={[
                { key: 'paper', label: 'Paper' },
                { key: 'ink', label: 'Ink' },
                ...(meta.brandColor
                  ? [{ key: 'brand' as const, label: 'Brand' }]
                  : []),
              ]}
              onChange={setSurface}
            />
          </Control>
        </div>

        <SizeRamp meta={meta} mono={view.mono} />

        <div className="px-5 sm:px-8 grid grid-cols-2 gap-2.5 pt-8">
          <CopyButton
            text={jsx}
            className="col-span-2 flex h-12 items-center justify-center bg-ink text-[14px] font-medium text-paper transition-[background-color,scale] duration-150 ease-out hover:bg-ink-2 active:scale-[0.98]"
            copied={
              <>
                <CheckGlyph /> Copied JSX
              </>
            }
          >
            <CopyGlyph /> Copy{' '}
            <span className="font-mono text-[13px] font-normal">
              &lt;{Comp} /&gt;
            </span>
          </CopyButton>
          <ActionCopy
            text={() => svg}
            label={`Copy ${variant} SVG`}
            disabled={!svg}
          />
          <ActionButton
            disabled={!svg}
            onClick={() => svg && downloadSvg(`${meta.id}_${variant}.svg`, svg)}
            label={`${meta.id}_${variant}.svg`}
          />
          <ActionButton
            disabled={!svg}
            onClick={() =>
              svg &&
              downloadPng(
                `${meta.id}_${variant}.png`,
                svg,
                256,
                getComputedStyle(document.documentElement).getPropertyValue(
                  '--ink',
                ),
              )
            }
            label="PNG 256×256"
          />
          <ActionCopy
            text={cdnUrl(meta, view.mono) ?? ''}
            label="Copy CDN URL"
          />
        </div>
      </div>

      <nav
        ref={navRef}
        aria-label="Inspector sections"
        className="sticky top-14 z-10 mt-12 flex gap-1 overflow-x-auto border-y border-rule bg-paper px-2.5 [scrollbar-width:none] sm:px-5.5"
      >
        {sections.map((s) => (
          <a
            key={s.id}
            href={`#${s.id}`}
            aria-current={active === s.id ? 'location' : undefined}
            onClick={(e) => {
              e.preventDefault()
              document
                .getElementById(s.id)
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }}
            className="relative shrink-0 px-2.5 py-3.5 text-[13px] font-medium text-ink-3 transition-colors hover:text-ink aria-[current]:text-ink"
          >
            {s.label}
            {s.id === 'addresses' && (
              <span className="nums ml-1.5 font-mono text-[11.5px] font-normal text-ink-3">
                {addresses.length}
              </span>
            )}
            <span
              aria-hidden
              className={`absolute inset-x-2.5 -bottom-px h-0.5 bg-ink transition-transform duration-300 ease-out-expo ${
                active === s.id ? 'scale-x-100' : 'scale-x-0'
              }`}
            />
          </a>
        ))}
      </nav>

      <Spec meta={meta} />
      {meta.type === 'token' && <Frames meta={meta} mono={view.mono} />}
      <Usage meta={meta} mono={view.mono} addresses={addresses} />
      {addresses.length > 0 && (
        <Addresses meta={meta} addresses={addresses} mono={view.mono} />
      )}
      <div className="h-16 shrink-0" />
    </>
  )
}

function cdnUrl(meta: IconMeta, mono: boolean) {
  const o = { mono }
  if (meta.type === 'chain') return chainIconUrl(meta.chainId ?? meta.id, o)
  if (meta.type === 'brand') return brandIconUrl(meta.id, o)
  return symbolIconUrl(meta.id, o)
}

const secondary =
  'flex h-11 min-w-0 items-center justify-center gap-2 border border-rule-2 px-3 text-[13px] text-ink transition-[border-color,background-color,scale] duration-150 ease-out hover:border-ink hover:bg-paper-2 active:scale-[0.98] disabled:opacity-40'

function ActionCopy({
  text,
  label,
  disabled,
}: {
  text: string | (() => string | null)
  label: string
  disabled?: boolean
}) {
  return (
    <CopyButton
      text={text}
      disabled={disabled}
      className={secondary}
      copied={
        <>
          <CheckGlyph /> Copied
        </>
      }
    >
      <CopyGlyph className="shrink-0" />{' '}
      <span className="truncate">{label}</span>
    </CopyButton>
  )
}

function ActionButton({
  label,
  onClick,
  disabled,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={secondary}
    >
      <DownloadGlyph className="shrink-0" />{' '}
      <span className="truncate">{label}</span>
    </button>
  )
}

const RAMP = [12, 16, 20, 24, 32, 48]

function SizeRamp({ meta, mono }: { meta: IconMeta; mono: boolean }) {
  return (
    <div className="mx-5 mt-6 flex items-end justify-between border border-rule px-6 pb-4 pt-5 sm:mx-8">
      {RAMP.map((s) => (
        <div key={s} className="flex flex-col items-center gap-2.5">
          <div className="flex h-12 items-center">
            <Icon
              value={meta.id}
              type={meta.type}
              size={s}
              mono={mono}
              className="text-ink"
              aria-hidden
            />
          </div>
          <span className="nums font-mono text-[11px] text-ink-3">{s}</span>
        </div>
      ))}
    </div>
  )
}

function Section({
  id,
  title,
  aside,
  children,
}: {
  id: string
  title: string
  aside?: ReactNode
  children: ReactNode
}) {
  return (
    <section
      id={id}
      className="px-5 sm:px-8 scroll-mt-28 pt-14"
      aria-labelledby={`${id}-h`}
    >
      <div className="mb-5 flex items-baseline justify-between gap-3">
        <h3
          id={`${id}-h`}
          className="text-[15px] font-semibold tracking-[-0.01em] text-ink"
        >
          {title}
        </h3>
        {aside && <div className="text-[13px] text-ink-3">{aside}</div>}
      </div>
      {children}
    </section>
  )
}

/* Title block: every field the metadata carries, like the box in the corner
   of a drawing sheet. */
function Spec({ meta }: { meta: IconMeta }) {
  const aliases = getAliases(meta.type, meta.id)
  const rows: [string, ReactNode][] = [
    ['Name', meta.name],
    ['ID', <span className="font-mono">{meta.id}</span>],
    ['Type', <span className="capitalize">{meta.type}</span>],
  ]
  if (meta.symbol)
    rows.push(['Symbol', <span className="font-mono">{meta.symbol}</span>])
  if (meta.chainId != null)
    rows.push([
      'Chain ID',
      <span className="nums font-mono">{meta.chainId}</span>,
    ])
  if (meta.brandColor)
    rows.push([
      'Brand',
      <CopyButton
        text={meta.brandColor}
        className="-mx-1 flex items-center gap-2 px-1 font-mono transition-[color,background-color,scale] duration-150 ease-out active:scale-[0.97] hover:bg-paper-3"
        copied={
          <>
            <CheckGlyph /> copied
          </>
        }
      >
        <span
          className="inline-block size-3.5 ring-1 ring-black/10"
          style={{ background: meta.brandColor }}
        />
        {meta.brandColor}
      </CopyButton>,
    ])
  rows.push([
    'Component',
    <span className="font-mono">{componentName(meta.id)}</span>,
  ])
  if (aliases.length)
    rows.push([
      aliases.length > 1 ? 'Aliases' : 'Alias',
      <span className="flex flex-wrap gap-1">
        {aliases.map((a) => (
          <span
            key={a}
            title={`"${a}" resolves to ${meta.id}`}
            className="bg-paper-3 px-1.5 font-mono text-[12px] leading-[22px] text-ink-2"
          >
            {a}
          </span>
        ))}
      </span>,
    ])

  return (
    <Section id="spec" title="Spec">
      <dl className="grid grid-cols-[7rem_1fr] border-l border-t border-rule text-[14px]">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="border-b border-r border-rule bg-paper-2 px-4 py-3 text-[13px] text-ink-3">
              {k}
            </dt>
            <dd className="min-w-0 border-b border-r border-rule px-4 py-3 text-ink">
              {v}
            </dd>
          </div>
        ))}
      </dl>
    </Section>
  )
}

function Frames({ meta, mono }: { meta: IconMeta; mono: boolean }) {
  const Comp = componentName(meta.id)
  return (
    <Section id="frames" title="Frames" aside="Click to copy JSX">
      <ul className="grid grid-cols-2 border-l border-t border-rule sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
        {FRAMES.map((f) => (
          <li key={f.id} className="border-b border-r border-rule">
            <CopyButton
              text={`import { FrameWrapper } from '@bgd-labs/icons-react/frames'\nimport { ${Comp} } from '@bgd-labs/icons-react/tokens'\n\n<FrameWrapper frame="${f.id}"${mono ? ' mono' : ''}>\n  <${Comp}${mono ? ' mono' : ''} />\n</FrameWrapper>`}
              className="group flex w-full flex-col items-center px-2 pb-5 pt-6 text-ink transition-[color,background-color,scale] duration-150 ease-out active:scale-[0.97] hover:bg-paper-2"
              copied={
                <span className="flex h-[108px] flex-col items-center justify-center gap-1.5 text-[13px]">
                  <CheckGlyph /> Copied
                </span>
              }
            >
              <span className="flex h-[108px] flex-col items-center gap-3.5">
                <FrameWrapper frame={f.id} size={44} mono={mono}>
                  <Icon value={meta.id} type="token" mono={mono} />
                </FrameWrapper>
                <span className="text-center leading-snug">
                  <span className="block text-[13px] font-medium text-ink">
                    {f.id}
                    {meta.symbol}
                  </span>
                  <span className="block text-[12px] text-ink-3">{f.note}</span>
                </span>
              </span>
            </CopyButton>
          </li>
        ))}
      </ul>
    </Section>
  )
}

type CodeTab = 'react' | 'dynamic' | 'svg' | 'cdn'

function Usage({
  meta,
  mono,
  addresses,
}: {
  meta: IconMeta
  mono: boolean
  addresses: AddressRecord[]
}) {
  const [tab, setTab] = useState<CodeTab>('react')
  const Comp = componentName(meta.id)
  const t = meta.type
  const m = mono ? ' mono' : ''
  const valueAttr =
    t === 'chain' && meta.chainId != null ? `{${meta.chainId}}` : `"${meta.id}"`
  const plain = addresses.find((a) => !a.frame)

  const code: Record<CodeTab, string> = {
    react: `import { ${Comp} } from '@bgd-labs/icons-react/${t}s'\n\n<${Comp}${m} />\n<${Comp}${m} size={24} className="text-ink" />`,
    dynamic: `import { Icon } from '@bgd-labs/icons-react'\n\n// resolves id, symbol, chain id or alias at runtime\n<Icon value=${valueAttr} type="${t}"${m} size={32} />`,
    svg: `import { getSvg } from '@bgd-labs/icons/svg'\n\nconst svg = getSvg('${meta.id}', '${mono ? 'mono' : 'full'}')\n// → '<svg viewBox="0 0 32 32" …>…</svg>' | null`,
    cdn:
      t === 'token' && plain
        ? `<!-- by (chainId, address); framed variants come pre-framed -->\n<img\n  src="${tokenIconUrl(plain.chainId, plain.address, { mono })}"\n  alt="${meta.symbol ?? meta.name}" width="32" height="32"\n/>\n\n<!-- by symbol id -->\n<img src="${symbolIconUrl(meta.id, { mono })}" />`
        : `<img\n  src="${cdnUrl(meta, mono)}"\n  alt="${meta.name}" width="32" height="32"\n/>\n\n<!-- 256×256 PNG -->\n<img src="${cdnUrl(meta, false)?.replace(/\.svg$/, '.png')}" />`,
  }
  const tabs: { key: CodeTab; label: string }[] = [
    { key: 'react', label: 'React' },
    { key: 'dynamic', label: '<Icon>' },
    { key: 'svg', label: 'SVG string' },
    { key: 'cdn', label: 'CDN' },
  ]

  return (
    <Section id="code" title="Code" aside={mono ? 'Showing mono' : undefined}>
      <div
        role="tablist"
        aria-label="Usage"
        className="-mx-2.5 mb-4 flex gap-1 overflow-x-auto [scrollbar-width:none]"
      >
        {tabs.map((x) => (
          <button
            key={x.key}
            type="button"
            role="tab"
            aria-selected={tab === x.key}
            onClick={() => setTab(x.key)}
            className={`relative shrink-0 px-2.5 py-2 text-[13px] font-medium transition-colors ${
              tab === x.key ? 'text-ink' : 'text-ink-3 hover:text-ink'
            }`}
          >
            {x.label}
            <span
              aria-hidden
              className={`absolute inset-x-2.5 bottom-0 h-0.5 bg-ink transition-transform duration-300 ease-out-expo ${
                tab === x.key ? 'scale-x-100' : 'scale-x-0'
              }`}
            />
          </button>
        ))}
      </div>
      <CodeBlock copyText={code[tab]}>{code[tab]}</CodeBlock>
      {tab === 'dynamic' && (
        <p className="mt-4 text-[13px] leading-relaxed text-ink-2">
          Pass <InlineCode>type</InlineCode> to disambiguate across tokens,
          chains and brands.
        </p>
      )}
    </Section>
  )
}

function Addresses({
  meta,
  addresses,
  mono,
}: {
  meta: IconMeta
  addresses: AddressRecord[]
  mono: boolean
}) {
  const groups = new Map<number, AddressRecord[]>()
  for (const a of addresses)
    (groups.get(a.chainId) ?? groups.set(a.chainId, []).get(a.chainId)!).push(a)

  return (
    <Section
      id="addresses"
      title="Addresses"
      aside={`${addresses.length} on ${groups.size} chain${groups.size > 1 ? 's' : ''}`}
    >
      <div className="flex flex-col gap-4">
        {[...groups].map(([chainId, list]) => {
          const chain = CHAINS_BY_ID.get(chainId)
          return (
            <div key={chainId} className="border border-rule">
              <div className="flex items-center gap-3 border-b border-rule bg-paper-2 px-4 py-3">
                <Icon value={chainId} type="chain" size={16} mono={mono} />
                <span className="text-sm font-medium text-ink">
                  {chain?.name ?? `Chain ${chainId}`}
                </span>
                <span className="nums ml-auto text-[12px] text-ink-3">
                  Chain ID {chainId}
                </span>
              </div>
              <ul>
                {list.map((a) => (
                  <li
                    key={a.address}
                    className="group flex items-center gap-3 border-b border-rule py-2.5 pl-4 pr-2 last:border-b-0"
                  >
                    <span className="shrink-0">
                      {a.frame ? (
                        <FrameWrapper frame={a.frame} size={20} mono={mono}>
                          <Icon value={meta.id} type="token" mono={mono} />
                        </FrameWrapper>
                      ) : (
                        <Icon
                          value={meta.id}
                          type="token"
                          size={20}
                          mono={mono}
                        />
                      )}
                    </span>
                    <span className="w-[4.5rem] shrink-0 truncate text-[12.5px] font-medium text-ink-2">
                      {a.frame ? `${a.frame}${meta.symbol}` : meta.symbol}
                    </span>
                    <span
                      className="min-w-0 grow truncate font-mono text-[12px] text-ink-3"
                      title={a.address}
                    >
                      {shortAddress(a.address)}
                    </span>
                    <CopyButton
                      text={a.address}
                      aria-label={`Copy address ${a.address}`}
                      title="Copy address"
                      className="relative grid size-7 shrink-0 place-items-center text-ink-3 transition-[color,background-color,scale] duration-150 ease-out before:absolute before:-inset-1.5 active:scale-[0.97] hover:text-ink"
                      copied={<CheckGlyph />}
                    >
                      <CopyGlyph />
                    </CopyButton>
                    <a
                      href={
                        tokenIconUrl(chainId, a.address, { mono }) ?? undefined
                      }
                      target="_blank"
                      rel="noreferrer"
                      aria-label="Open CDN SVG"
                      title="Open on the CDN"
                      className="relative grid size-7 shrink-0 place-items-center text-ink-3 transition-[color,background-color,scale] duration-150 ease-out before:absolute before:-inset-1.5 active:scale-[0.97] hover:text-ink"
                    >
                      <ExternalGlyph />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </div>
    </Section>
  )
}

/* ───────────────────────────── empty states ───────────────────────────── */

function Overview() {
  return (
    <div className="flex flex-col">
      <div className="border-b border-rule bg-paper-2 px-10 pb-8 pt-10">
        <HeaderArt aria-hidden className="header-art h-auto w-full" />
      </div>
      <div className="flex flex-col gap-10 px-8 pb-14 pt-10">
        <div>
          <h2 className="text-[24px] font-semibold leading-[1.2] tracking-[-0.025em] text-ink">
            Web3 icons, drawn to one 32×32 grid.
          </h2>
          <p className="mt-4 text-[15px] leading-[1.65] text-ink-2">
            Every token, chain and brand ships full-colour and a hand-tuned mono
            variant. Use them as React components, raw SVG strings, or straight
            from the address CDN. Pick an icon to inspect it.
          </p>
        </div>
        <CodeBlock copyText="pnpm add @bgd-labs/icons-react" label="Install">
          pnpm add @bgd-labs/icons-react
        </CodeBlock>
        <CodeBlock
          label="Render"
          copyText={`import { Icon } from '@bgd-labs/icons-react'\n\n<Icon value="usdc" />\n<Icon value={8453} type="chain" mono />`}
        >{`import { Icon } from '@bgd-labs/icons-react'

<Icon value="usdc" />
<Icon value={8453} type="chain" mono />`}</CodeBlock>
        <div>
          <h3 className="mb-4 text-[15px] font-semibold tracking-[-0.01em] text-ink">
            Keyboard
          </h3>
          <dl className="grid grid-cols-[auto_1fr] items-center gap-x-5 gap-y-2.5 text-[14px] text-ink-2">
            {[
              ['/', `Search (or ${MOD_KEY}K)`],
              ['↓', 'Search to grid'],
              ['← ↑ ↓ →', 'Browse; the inspector follows'],
              ['M', 'Full / mono'],
              ['W', 'Wireframe'],
              ['Esc', 'Close inspector'],
            ].map(([k, v]) => (
              <div key={k} className="contents">
                <dt>
                  <kbd className="border border-rule-2 bg-paper px-1.5 font-mono text-[11px] leading-[22px] text-ink shadow-[0_1px_0_var(--rule-2)]">
                    {k}
                  </kbd>
                </dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <p className="text-[14px] leading-[1.6] text-ink-2">
          Paste a token address into search to find its icon on any supported
          chain, aTokens and other framed variants included.
        </p>
      </div>
    </div>
  )
}

function Missing({ route }: { route: Extract<Route, { name: 'icon' }> }) {
  return (
    <>
      <CloseBar label="not found" />
      <div className="grid grow place-items-center px-6 py-16 text-center">
        <div>
          <p className="text-[17px] font-semibold tracking-[-0.01em] text-ink">
            No such icon
          </p>
          <p className="mt-2 text-sm text-ink-2">
            Nothing resolves to <InlineCode>{route.id}</InlineCode> as a{' '}
            <InlineCode>{route.type}</InlineCode>.
          </p>
          <button
            type="button"
            onClick={() => navigate({ name: 'gallery' })}
            className="mt-6 h-10 border border-rule-2 px-4 text-[14px] text-ink transition-[border-color,scale] duration-150 ease-out hover:border-ink active:scale-[0.97]"
          >
            Back to all icons
          </button>
        </div>
      </div>
    </>
  )
}

/** Keep both ends: people check an address by its head and its tail. */
function shortAddress(a: string) {
  return a.length > 24 ? `${a.slice(0, 12)}…${a.slice(-10)}` : a
}

function Control({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <span aria-hidden className="text-[12px] text-ink-3">
        {label}
      </span>
      {children}
    </div>
  )
}

/** The section whose top has passed under the sticky nav, read from the
 *  nav's scroll container. At the very bottom the last section wins, since
 *  a short one may never reach the line. */
function useScrollSpy(ids: string[]) {
  const navRef = useRef<HTMLElement>(null)
  const [active, setActive] = useState(ids[0])
  const key = ids.join()
  useEffect(() => {
    const nav = navRef.current
    const root = nav?.parentElement
    if (!nav || !root) return
    const list = key.split(',')
    const onScroll = () => {
      const line = nav.getBoundingClientRect().bottom + 8
      let current = list[0]
      for (const id of list) {
        const top = document.getElementById(id)?.getBoundingClientRect().top
        if (top != null && top <= line) current = id
      }
      const end = root.scrollHeight - root.clientHeight
      if (end > 0 && root.scrollTop >= end - 2) current = list[list.length - 1]
      setActive(current)
    }
    onScroll()
    root.addEventListener('scroll', onScroll, { passive: true })
    return () => root.removeEventListener('scroll', onScroll)
  }, [key])
  return [navRef, active] as const
}
