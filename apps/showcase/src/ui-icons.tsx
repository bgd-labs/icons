import type { SVGProps } from 'react'

/**
 * The showcase's own interface glyphs: drawn on a 16-unit grid with one 1.5
 * stroke, square caps, mitred joins — drafting-pen linework, so the chrome
 * never competes with the catalogue's full-colour icons.
 */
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

export const SearchGlyph = (p: P) => (
  <Glyph {...p}>
    <circle cx="7" cy="7" r="4.25" />
    <path d="M10.25 10.25 13.5 13.5" />
  </Glyph>
)

export const CloseGlyph = (p: P) => (
  <Glyph {...p}>
    <path d="m4 4 8 8M12 4l-8 8" />
  </Glyph>
)

export const CopyGlyph = (p: P) => (
  <Glyph {...p}>
    <path d="M5.5 5.5h7v7h-7z" />
    <path d="M3.5 10.5v-7h7" />
  </Glyph>
)

export const CheckGlyph = (p: P) => (
  <Glyph {...p}>
    <path d="m3.5 8.5 3 3 6-7" />
  </Glyph>
)

export const DownloadGlyph = (p: P) => (
  <Glyph {...p}>
    <path d="M8 2.5v7.5M4.75 7 8 10.25 11.25 7M3 13.25h10" />
  </Glyph>
)

export const ArrowGlyph = (p: P) => (
  <Glyph {...p}>
    <path d="M13 8H3.5M7 4.5 3.5 8 7 11.5" />
  </Glyph>
)

export const ExternalGlyph = (p: P) => (
  <Glyph {...p}>
    <path d="M6.5 3.5h-3v9h9v-3M9 3.5h3.5V7M12.5 3.5 7.5 8.5" />
  </Glyph>
)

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

export const AutoGlyph = (p: P) => (
  <Glyph {...p}>
    <circle cx="8" cy="8" r="5.25" />
    <path d="M8 2.75v10.5" />
    <path
      d="M8 2.75a5.25 5.25 0 0 1 0 10.5Z"
      fill="currentColor"
      stroke="none"
    />
  </Glyph>
)

export const GitHubGlyph = (p: P) => (
  <svg width={16} height={16} viewBox="0 0 16 16" aria-hidden {...p}>
    <path
      fill="currentColor"
      d="M8 .2a8 8 0 0 0-2.53 15.59c.4.07.55-.17.55-.38v-1.33c-2.22.48-2.69-1.07-2.69-1.07-.36-.92-.89-1.17-.89-1.17-.73-.5.05-.49.05-.49.8.06 1.23.83 1.23.83.71 1.22 1.87.87 2.33.66.07-.52.28-.87.5-1.07-1.77-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.28.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8 8 0 0 0 8 .2"
    />
  </svg>
)
