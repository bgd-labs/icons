import { href } from './router'

/** Top band on every sub-page: one well-placed way back to the grid. */
export function BackBar() {
  return (
    <div className="mx-auto w-full max-w-5xl border-x border-rule bg-paper">
      <a
        href={href({ name: 'gallery' })}
        className="group inline-flex items-center gap-2 px-7 py-5 text-sm font-medium text-ink-4 transition-colors hover:text-ink"
      >
        <span
          aria-hidden
          className="transition-transform duration-200 group-hover:-translate-x-0.5"
        >
          ←
        </span>
        All icons
      </a>
    </div>
  )
}
