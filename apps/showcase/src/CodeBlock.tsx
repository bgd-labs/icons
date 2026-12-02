import type { ReactNode } from 'react'
import { CopyButton } from './CopyButton'
import { CheckGlyph, CopyGlyph } from './ui-icons'

/**
 * Code panel shared by the inspector and docs: a graphite plate in mono type,
 * wrapping long lines. Pass `copyText` to add a copy control.
 */
export function CodeBlock({
  children,
  copyText,
  label,
}: {
  children: string
  copyText?: string
  label?: ReactNode
}) {
  return (
    <figure className="group/code relative bg-code text-code-ink">
      {label && (
        <figcaption className="flex items-center justify-between border-b border-white/10 px-5 py-3 text-[12.5px] font-medium text-code-ink-2">
          {label}
        </figcaption>
      )}
      <pre
        className={`overflow-x-auto whitespace-pre-wrap px-5 py-4.5 font-mono text-[13px] leading-[1.7] [overflow-wrap:anywhere] ${copyText != null && !label ? 'pr-14' : ''}`}
      >
        <code>{children}</code>
      </pre>
      {copyText != null && (
        <CopyButton
          text={copyText}
          aria-label="Copy code"
          copied={<CheckGlyph />}
          className={`absolute grid size-8 place-items-center bg-code text-code-ink-2 transition-[color,background-color,scale] hover:bg-white/10 hover:text-code-ink before:absolute before:-inset-1 active:scale-[0.97] ${label ? 'top-1.5' : 'top-2.5'} right-2.5`}
        >
          <CopyGlyph />
        </CopyButton>
      )}
    </figure>
  )
}

/** Inline monospace token for prose. */
export function InlineCode({ children }: { children: ReactNode }) {
  return (
    <code className="bg-paper-3 px-1 py-px font-mono text-[0.86em] text-ink">
      {children}
    </code>
  )
}
