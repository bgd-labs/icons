import type { ReactNode } from 'react'
import { CopyButton } from './CopyButton'

/**
 * Dark, horizontally scrollable code block shared by the docs and icon pages.
 * Pass `copyText` to overlay a copy button in the top-right corner. Inside a
 * narrow container (the docked icon panel) the text shrinks and the button
 * moves up beside the block's label, so short lines don't wrap around it.
 */
export function CodeBlock({
  children,
  copyText,
}: {
  children: string
  copyText?: string
}) {
  return (
    <div className="relative">
      <pre
        className={`overflow-x-auto whitespace-pre-wrap bg-code p-4 text-sm text-code-ink [overflow-wrap:anywhere] @max-xl:text-xs @max-xl:leading-5 ${copyText != null ? 'pr-20 @max-xl:pr-4' : ''}`}
      >
        <code>{children}</code>
      </pre>
      {copyText != null && (
        <CopyButton
          text={copyText}
          className="absolute right-2 top-2 border border-white/10 bg-code/80 px-2.5 py-1 text-xs font-medium text-code-ink-2 backdrop-blur-sm transition-[color,border-color,scale] hover:border-white/25 hover:text-code-ink active:scale-[0.96] @max-xl:-top-[1.375rem] @max-xl:right-0 @max-xl:border-0 @max-xl:bg-transparent @max-xl:px-0 @max-xl:py-0 @max-xl:text-ink-4 @max-xl:backdrop-blur-none @max-xl:hover:text-ink"
        >
          Copy
        </CopyButton>
      )}
    </div>
  )
}

/** Inline monospace token for prose. */
export function InlineCode({ children }: { children: ReactNode }) {
  return (
    <code className="rounded bg-paper-3 px-1 py-0.5 font-mono text-[0.85em] text-ink">
      {children}
    </code>
  )
}
