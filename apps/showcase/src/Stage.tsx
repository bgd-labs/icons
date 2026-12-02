import type { IconMeta } from '@bgd-labs/icons'
import { Icon } from '@bgd-labs/icons-react'
import type { CSSProperties } from 'react'
import { isInstantNavigation } from './router'

export type Surface = 'paper' | 'ink' | 'brand'

const SHAPES = /<(path|circle|rect|ellipse|line|polyline|polygon)\b/g

/** Stretch a 32×32 SVG string to its container and normalise every shape's
 *  length to 1, so the draft-in dash animation works on any geometry. */
function prepare(svg: string): string {
  return svg
    .replace(/(<svg[^>]*?)\swidth="[^"]*"/, '$1')
    .replace(/(<svg[^>]*?)\sheight="[^"]*"/, '$1')
    .replace('<svg', '<svg width="100%" height="100%"')
    .replace(SHAPES, '<$1 pathLength="1"')
}

function surfaceStyle(surface: Surface, brand?: string): CSSProperties {
  if (surface === 'ink')
    return {
      background: 'var(--ink)',
      color: 'var(--paper)',
      ['--rule' as string]:
        'color-mix(in oklch, var(--paper) 10%, transparent)',
      ['--rule-2' as string]:
        'color-mix(in oklch, var(--paper) 20%, transparent)',
    }
  if (surface === 'brand' && brand)
    return {
      background: brand,
      color: '#fff',
      ['--rule' as string]: 'rgb(255 255 255 / 0.14)',
      ['--rule-2' as string]: 'rgb(255 255 255 / 0.28)',
    }
  return { background: 'var(--paper-2)', color: 'var(--ink)' }
}

const RULER = [0, 8, 16, 24, 32]

/**
 * The drawing sheet: the icon at 1 unit = 1/32 of the stage on the same
 * 32-unit grid it was authored on, with rulers and a redline dimension.
 * Picking an icon replays the draft: linework strokes in, then the ink
 * floods underneath and the construction lines fade (unless Wire is on).
 */
export function Stage({
  meta,
  svg,
  mono,
  wire,
  surface,
}: {
  meta: IconMeta
  svg: string | null
  mono: boolean
  wire: boolean
  surface: Surface
}) {
  const k = `${meta.type}:${meta.id}:${mono ? 'm' : 'f'}`
  // Arrow-key browsing swaps the drawing instantly; the draft plays when an
  // icon is picked by click or link.
  const animate = !isInstantNavigation()
  const prepared = svg ? prepare(svg) : null

  return (
    <div className="mx-auto w-full max-w-[min(100%,calc(40vh+1.75rem))] pl-6 pr-1 pt-5 lg:max-w-[min(100%,calc(38vh+1.75rem))]">
      {/* top ruler */}
      <div
        className="relative mb-2 h-3 font-mono text-[10px] leading-none text-ink-3"
        aria-hidden
      >
        {RULER.map((n) => (
          <span
            key={n}
            className="nums absolute -translate-x-1/2"
            style={{ left: `${(n / 32) * 100}%` }}
          >
            {n}
          </span>
        ))}
      </div>
      <div className="relative">
        {/* left ruler */}
        <div
          className="absolute -left-5 inset-y-0 w-4 font-mono text-[10px] leading-none text-ink-3"
          aria-hidden
        >
          {RULER.slice(1, -1).map((n) => (
            <span
              key={n}
              className="nums absolute right-0 -translate-y-1/2"
              style={{ top: `${(n / 32) * 100}%` }}
            >
              {n}
            </span>
          ))}
        </div>

        <div
          className="relative aspect-square w-full overflow-hidden transition-[background-color,color] duration-300"
          style={surfaceStyle(surface, meta.brandColor)}
          role="img"
          aria-label={`${meta.name} ${mono ? 'mono' : 'full'} icon, ${wire ? 'wireframe' : 'solid'}, drawn on a 32 unit grid`}
        >
          {!wire && (
            <div
              key={`ink:${k}`}
              className={`${animate ? 'ink-in' : ''} absolute inset-0`}
            >
              {prepared ? (
                <div
                  className="size-full"
                  dangerouslySetInnerHTML={{ __html: prepared }}
                />
              ) : (
                <Icon
                  value={meta.id}
                  type={meta.type}
                  mono={mono}
                  size="100%"
                  aria-hidden
                />
              )}
            </div>
          )}
          {prepared && (wire || animate) && (
            <div
              key={`wire:${k}:${wire}`}
              className={`wire absolute inset-0 ${animate ? 'draft-in' : ''} ${wire ? '' : 'wire-fade'}`}
              style={{ color: wire ? 'currentColor' : 'var(--red)' }}
              dangerouslySetInnerHTML={{ __html: prepared }}
            />
          )}
          <div
            className={`drafting absolute inset-0 transition-opacity duration-300 ${wire ? 'opacity-100' : 'opacity-30'}`}
          />
        </div>
      </div>
      {/* redline dimension */}
      <div className="mt-2.5 flex items-center gap-2 text-red" aria-hidden>
        <span className="h-2.5 w-px bg-current" />
        <span className="h-px grow bg-current" />
        <span className="nums font-mono text-[11px]">
          32 × 32 · viewBox 0 0 32 32
        </span>
        <span className="h-px grow bg-current" />
        <span className="h-2.5 w-px bg-current" />
      </div>
    </div>
  )
}
