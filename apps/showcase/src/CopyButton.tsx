import {
  useEffect,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from 'react'

interface CopyButtonProps extends Omit<
  ComponentPropsWithoutRef<'button'>,
  'children'
> {
  /** Text written to the clipboard on click (or a thunk, for lazy payloads). */
  text: string | (() => string | null | undefined)
  /** Idle content. */
  children: ReactNode
  /** Content shown briefly after a successful copy. */
  copied?: ReactNode
}

/**
 * Copies `text` and swaps to `copied` for ~1.2s. Both states share one grid
 * cell so the button keeps the width of the wider one and never reflows its
 * neighbours; they cross-fade rather than hard-cut.
 */
export function CopyButton({
  text,
  children,
  copied: copiedContent = 'Copied',
  ...rest
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<number>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const onClick = () => {
    const value = typeof text === 'function' ? text() : text
    if (!value) return
    navigator.clipboard.writeText(value).then(() => {
      setCopied(true)
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setCopied(false), 1200)
    })
  }

  const swap =
    'col-start-1 row-start-1 inline-flex items-center justify-center gap-1.5 transition-[opacity,scale,filter] duration-200 ease-out'
  const hidden = { opacity: 0, scale: '0.92', filter: 'blur(2px)' }

  return (
    <button type="button" onClick={onClick} {...rest}>
      <span className="grid">
        <span
          aria-hidden={copied}
          className={swap}
          style={copied ? hidden : undefined}
        >
          {children}
        </span>
        <span
          aria-hidden={!copied}
          className={swap}
          style={copied ? undefined : hidden}
        >
          {copiedContent}
        </span>
      </span>
      <span className="sr-only" aria-live="polite">
        {copied ? 'Copied to clipboard' : ''}
      </span>
    </button>
  )
}
