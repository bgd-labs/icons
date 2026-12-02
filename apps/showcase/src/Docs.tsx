import type { ReactNode } from 'react'
import { CodeBlock, InlineCode } from './CodeBlock'
import { Footer } from './Footer'
import { COLUMN } from './layout'
import { CONTRIBUTING_URL } from './links'

const linkCls =
  'text-ink font-medium underline decoration-rule-2 underline-offset-[3px] hover:decoration-ink'

const slug = (t: string) =>
  t
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

const TOC = [
  'Install',
  'Render any icon',
  'Per-icon components',
  'The mono prop',
  'Frames',
  'Without React',
  'Address CDN',
  'Runtime fallback',
  'Adding an icon',
  'SVG rules',
  'Metadata',
  'Regenerating files',
]

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section id={slug(title)} className="flex scroll-mt-24 flex-col gap-5">
      <h2 className="text-[21px] font-semibold leading-tight tracking-[-0.02em] text-ink">
        {title}
      </h2>
      {children}
    </section>
  )
}

function P({ children }: { children: ReactNode }) {
  return (
    <p className="max-w-[68ch] text-[15px] leading-relaxed text-ink-2">
      {children}
    </p>
  )
}

function Bullets({ items }: { items: ReactNode[] }) {
  return (
    <ul className="flex max-w-[68ch] list-disc flex-col gap-2 pl-5 text-[15px] leading-relaxed text-ink-2 marker:text-rule-2">
      {items.map((it, i) => (
        <li key={i}>{it}</li>
      ))}
    </ul>
  )
}

function Table({ head, rows }: { head: ReactNode[]; rows: ReactNode[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm border-collapse">
        <thead>
          <tr className="border-b border-rule-2 text-left">
            {head.map((h, i) => (
              <th
                key={i}
                className="whitespace-nowrap py-3 pr-5 text-[13px] font-medium text-ink-3"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-rule align-top">
              {r.map((c, j) => (
                <td key={j} className="py-3 pr-5 text-ink-2">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/**
 * Docs as plain JSX — keeps the showcase zero-dependency (no markdown
 * renderer), matching core's zero-dep ethos. The canonical reference is the
 * repo README; this is the quick-start.
 */
export default function Docs() {
  return (
    <main className="flex grow flex-col">
      <div
        className={`${COLUMN} grid grow border-rule bg-paper lg:grid-cols-[240px_minmax(0,1fr)]`}
      >
        <nav
          aria-label="On this page"
          className="hidden border-r border-rule lg:block"
        >
          <ul className="sticky top-16 flex flex-col gap-0.5 py-14 pl-8 pr-5">
            {TOC.map((t) => (
              <li key={t}>
                <a
                  href={`#${slug(t)}`}
                  onClick={(e) => {
                    e.preventDefault()
                    document
                      .getElementById(slug(t))
                      ?.scrollIntoView({ behavior: 'smooth' })
                  }}
                  className="block py-1.5 text-[14px] text-ink-3 transition-colors hover:text-ink"
                >
                  {t}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="min-w-0">
          <article className="flex max-w-[54rem] flex-col gap-16 px-5 pb-24 pt-14 sm:px-10 lg:px-16 lg:pt-16">
            <header className="flex flex-col gap-4 border-b border-rule pb-12">
              <h1 className="text-[40px] font-semibold leading-[1.1] tracking-[-0.03em] text-ink">
                Docs
              </h1>
              <p className="max-w-[60ch] text-[17px] text-ink-2">
                Everything you need to drop web3 icons into your app.
              </p>
            </header>

            <Section title="Install">
              <CodeBlock>pnpm add @bgd-labs/icons-react</CodeBlock>
            </Section>

            <Section title="Render any icon">
              <P>
                <InlineCode>{'<Icon>'}</InlineCode> resolves by canonical id,
                symbol, chain id, or alias. Pass <InlineCode>type</InlineCode>{' '}
                to disambiguate across token / chain / brand.
              </P>
              <CodeBlock>{`import { Icon } from '@bgd-labs/icons-react'

<Icon value="eth" type="token" size={32} />`}</CodeBlock>
            </Section>

            <Section title="Per-icon components">
              <P>
                Import a single icon when you only need a few. They are
                tree-shakeable, so unused icons drop out of the bundle.
              </P>
              <CodeBlock>{`import { EthIcon } from '@bgd-labs/icons-react/tokens'

<EthIcon size={32} />`}</CodeBlock>
            </Section>

            <Section title="The mono prop">
              <P>
                Every icon ships a full-color and a single-color variant. Add{' '}
                <InlineCode>mono</InlineCode> to render the{' '}
                <InlineCode>currentColor</InlineCode> version — it inherits the
                surrounding text color. There is no{' '}
                <InlineCode>variant</InlineCode> prop.
              </P>
              <CodeBlock>{`<Icon value="eth" type="token" mono />
<span style={{ color: 'rebeccapurple' }}>
  <EthIcon mono />
</span>`}</CodeBlock>
            </Section>

            <Section title="Frames">
              <P>
                Aave derivatives reuse the underlying token icon inside a frame:{' '}
                <InlineCode>a</InlineCode> (aToken), <InlineCode>wa</InlineCode>{' '}
                (wrapped/static aToken), <InlineCode>stk</InlineCode> (Safety
                Module stake) and <InlineCode>stkwa</InlineCode> (staked
                waToken). Frames compose at runtime, so there is no asset per
                token × frame.
              </P>
              <CodeBlock>{`import { FrameWrapper } from '@bgd-labs/icons-react/frames'
import { UsdcIcon } from '@bgd-labs/icons-react/tokens'

<FrameWrapper frame="a" size={32}>
  <UsdcIcon />
</FrameWrapper>`}</CodeBlock>
            </Section>

            <Section title="Without React">
              <P>
                The core package is dependency-free and returns raw SVG strings
                — useful for server rendering, emails, or downloads.
              </P>
              <CodeBlock>{`import { getSvg } from '@bgd-labs/icons/svg'
import { listIcons, getMeta } from '@bgd-labs/icons'

getSvg('eth', 'mono')   // → "<svg …>…</svg>" | null
listIcons('token')      // → IconMeta[]
getMeta('wbnb')         // → resolves alias → bnb metadata`}</CodeBlock>
            </Section>

            <Section title="Address CDN">
              <P>
                No JavaScript needed: every release publishes static{' '}
                <InlineCode>.svg</InlineCode>,{' '}
                <InlineCode>_mono.svg</InlineCode> and 256×256{' '}
                <InlineCode>.png</InlineCode> files keyed by chain id and
                lowercase address. Framed tokens (aTokens, waTokens, stkTokens)
                come pre-framed. Native gas tokens use the ERC-7528 address{' '}
                <InlineCode>0xeeee…eeee</InlineCode>.
              </P>
              <CodeBlock>{`<img
  src="https://icons.bgdlabs.com/v1/tokens/1/0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48.svg"
  alt="USDC" width="32" height="32" referrerpolicy="no-referrer"
/>
<img src="https://icons.bgdlabs.com/v1/chains/1.svg" alt="Ethereum" />`}</CodeBlock>
              <P>
                Already using <InlineCode>@bgd-labs/icons</InlineCode>? Build
                the URLs with validated helpers from{' '}
                <InlineCode>@bgd-labs/icons/cdn</InlineCode>.
              </P>
              <CodeBlock>{`import { tokenIconUrl, chainIconUrl } from '@bgd-labs/icons/cdn'

tokenIconUrl(1, '0xA0b8…eB48')            // EIP-55 in, lowercase out
tokenIconUrl(1, '0xA0b8…eB48', { format: 'png' })
chainIconUrl(8453, { mono: true })`}</CodeBlock>
            </Section>

            <Section title="Runtime fallback">
              <P>
                Off by default. With <InlineCode>enableFallback</InlineCode>,{' '}
                <InlineCode>{'<Icon>'}</InlineCode> can render an icon, symbol,
                alias or chain id that shipped in a release newer than the one
                you installed. It loads one catalogue manifest, resolves the
                value against it, and fetches only that SVG. Anything else
                renders the placeholder.
              </P>
              <CodeBlock>{`import { IconProvider } from '@bgd-labs/icons-react'

<IconProvider enableFallback>
  <App />
</IconProvider>`}</CodeBlock>
              <P>
                The catalogue ships inside the npm package and is served by
                jsDelivr, not by <InlineCode>icons.bgdlabs.com</InlineCode>.
                jsDelivr serves every published version at its own URL. The
                default tracks the latest release in your major version, and the
                SVGs come from the exact release the manifest names, cached as
                immutable. The address CDN only holds the latest deploy, so it
                has no versions to pin. Allow{' '}
                <InlineCode>cdn.jsdelivr.net</InlineCode> in{' '}
                <InlineCode>connect-src</InlineCode> if you use a CSP. To freeze
                the content, pin an exact version:
              </P>
              <CodeBlock>{`<IconProvider
  enableFallback
  baseUrl="https://cdn.jsdelivr.net/npm/@bgd-labs/icons@0.7.0/catalogue/v1"
>
  <App />
</IconProvider>`}</CodeBlock>
            </Section>

            <hr className="border-rule" />

            <P>
              Contributing an icon? Open a pull request. The steps below cover
              the layout; the authoritative guide, including the{' '}
              <InlineCode>pnpm icon:add</InlineCode> helper, is{' '}
              <a
                href={CONTRIBUTING_URL}
                target="_blank"
                rel="noreferrer"
                className={linkCls}
              >
                CONTRIBUTING.md
              </a>
              .
            </P>

            <Section title="Adding an icon">
              <P>
                Each icon is a{' '}
                <span className="font-semibold text-ink">triplet</span> under{' '}
                <InlineCode>{'assets/<type>/'}</InlineCode> — where{' '}
                <InlineCode>{'<type>'}</InlineCode> is{' '}
                <InlineCode>tokens</InlineCode>, <InlineCode>chains</InlineCode>
                , or <InlineCode>brands</InlineCode>.
              </P>
              <Table
                head={['File', 'Purpose']}
                rows={[
                  [
                    <InlineCode>{'<id>_full.svg'}</InlineCode>,
                    'Full-color authored SVG',
                  ],
                  [
                    <InlineCode>{'<id>_mono.svg'}</InlineCode>,
                    'Single-color variant using currentColor',
                  ],
                  [<InlineCode>{'<id>.json'}</InlineCode>, 'Metadata'],
                ]}
              />
              <P>
                <InlineCode>{'<id>'}</InlineCode> is lowercase alphanumeric (
                <InlineCode>{'^[a-z0-9]+$'}</InlineCode>) and unique within its
                type. For tokens it's the symbol lowercased with
                non-alphanumerics stripped (<InlineCode>PT-eUSDe</InlineCode> →{' '}
                <InlineCode>pteusde</InlineCode>); for chains and brands, a
                hand-chosen slug.
              </P>
            </Section>

            <Section title="SVG rules">
              <P>Both SVGs must:</P>
              <Bullets
                items={[
                  <>
                    Be <span className="font-semibold text-ink">32×32</span>{' '}
                    with <InlineCode>viewBox="0 0 32 32"</InlineCode>.
                  </>,
                  <>
                    Contain no <InlineCode>{'<script>'}</InlineCode>,{' '}
                    <InlineCode>{'<text>'}</InlineCode>,{' '}
                    <InlineCode>{'<image>'}</InlineCode>, event handlers, or
                    external references — these are rejected by{' '}
                    <InlineCode>pnpm validate</InlineCode> and stripped at
                    render time.
                  </>,
                ]}
              />
              <P>
                The <InlineCode>mono</InlineCode> variant additionally uses{' '}
                <InlineCode>currentColor</InlineCode> for every fill/stroke (no
                hardcoded colors) and is hand-simplified to read at small sizes
                — not a mechanical recolor of the full art.
              </P>
            </Section>

            <Section title="Metadata">
              <P>
                <InlineCode>{'<id>.json'}</InlineCode> describes the icon.
                Unknown fields are rejected, so typos can't silently change
                behavior.
              </P>
              <Table
                head={['Field', 'Token', 'Chain', 'Brand', 'Notes']}
                rows={[
                  [
                    <InlineCode>name</InlineCode>,
                    '✓',
                    '✓',
                    '✓',
                    'Display name',
                  ],
                  [
                    <InlineCode>symbol</InlineCode>,
                    '✓',
                    '—',
                    '—',
                    'Ticker, display-cased',
                  ],
                  [
                    <InlineCode>chainId</InlineCode>,
                    '—',
                    '✓',
                    '—',
                    'Positive integer',
                  ],
                  [
                    <InlineCode>brandColor</InlineCode>,
                    'opt',
                    'opt',
                    'opt',
                    '#rrggbb',
                  ],
                  [
                    <InlineCode>aliases</InlineCode>,
                    'opt',
                    'opt',
                    'opt',
                    'Extra ids that resolve here',
                  ],
                  [
                    <InlineCode>bundle</InlineCode>,
                    'opt',
                    'opt',
                    'opt',
                    'Ship eagerly (rare)',
                  ],
                ]}
              />
              <CodeBlock>{`// assets/tokens/aave.json
{
  "symbol": "AAVE",
  "name": "Aave",
  "aliases": ["AAVE.e"],
  "brandColor": "#9391f0"
}`}</CodeBlock>
            </Section>

            <Section title="Regenerating files">
              <P>
                After adding or editing assets, regenerate the derived code.
                Generated output lives in{' '}
                <InlineCode>src/generated/</InlineCode> (gitignored).
              </P>
              <CodeBlock>{`pnpm validate   # SVG + metadata checks; auto-fixes mono colors & SVGO optimization (edits assets/)
pnpm generate   # rebuilds src/generated/ — components, SVG maps, id unions
pnpm build      # non-mutating validate:check + generate, then builds both packages`}</CodeBlock>
              <P>
                <InlineCode>pnpm build</InlineCode> runs the non-mutating{' '}
                <InlineCode>validate:check</InlineCode>, so commit whatever{' '}
                <InlineCode>pnpm validate</InlineCode> auto-fixes first. Then{' '}
                <InlineCode>pnpm test</InlineCode> to verify, and{' '}
                <InlineCode>pnpm changeset</InlineCode> for any consumer-visible
                change.
              </P>
            </Section>
          </article>
        </div>
      </div>
      <Footer />
    </main>
  )
}
