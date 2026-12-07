import { useTheme } from './theme'
import { MoonGlyph, SunGlyph } from './ui-icons'

export function ThemeToggle() {
  const { theme, toggle } = useTheme()
  const Glyph = theme === 'dark' ? MoonGlyph : SunGlyph
  const label = `Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className="-m-2 grid size-8 place-items-center text-ink-4 transition-colors hover:text-ink"
    >
      <Glyph />
    </button>
  )
}
