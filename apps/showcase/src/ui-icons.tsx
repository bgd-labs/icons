import type { SVGProps } from 'react'

/** Theme toggle glyphs: 16-unit grid, one 1.5 stroke. */
type P = SVGProps<SVGSVGElement>

function Glyph({ children, ...props }: P) {
  return (
    <svg
      width={16}
      height={16}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden
      {...props}
    >
      {children}
    </svg>
  )
}

export const SunGlyph = (p: P) => (
  <Glyph {...p}>
    <circle cx="8" cy="8" r="2.75" />
    <path d="M8 1.75v1.5M8 12.75v1.5M1.75 8h1.5M12.75 8h1.5M3.6 3.6l1 1M11.4 11.4l1 1M3.6 12.4l1-1M11.4 4.6l1-1" />
  </Glyph>
)

export const MoonGlyph = (p: P) => (
  <Glyph {...p}>
    <path d="M12.75 9.75A5.25 5.25 0 1 1 6.25 3.25a4.25 4.25 0 0 0 6.5 6.5Z" />
  </Glyph>
)
