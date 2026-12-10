import type { IconType } from '@bgd-labs/icons'
import { IconProvider } from '@bgd-labs/icons-react'
import {
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import Gallery from './Gallery'
import { prefetchOnIdle } from './lazy-data'
import { TWO_PANEL_QUERY, useMediaQuery } from './media'
import { navigate, useRoute } from './router'
import { useTheme } from './theme'

const Docs = lazy(() => import('./Docs'))
const IconDetail = lazy(() => import('./IconDetail'))

export interface Filter {
  query: string
  type: IconType | 'all'
}

export interface Selection {
  type: string
  id: string
}

export default function App() {
  const route = useRoute()
  const { theme } = useTheme()
  // Lives here, not in the gallery, so the search survives a trip to an icon
  // page and back.
  const [filter, setFilter] = useState<Filter>({ query: '', type: 'all' })
  // On a wide screen an icon opens in a panel beside the grid; on a narrow
  // one it gets its own page.
  const wide = useMediaQuery(TWO_PANEL_QUERY)
  const view =
    route.name === 'docs'
      ? 'docs'
      : route.name === 'icon' && !wide
        ? 'icon'
        : 'gallery'
  const selection: Selection | null =
    route.name === 'icon' ? { type: route.type, id: route.id } : null

  useEffect(prefetchOnIdle, [])

  // Sub-pages open at the top; coming back to the grid returns to where you
  // left it, and picking icons in the panel doesn't move the grid at all.
  // The position is recorded while scrolling, because by the time the view
  // changes the gallery is already gone and the page has shrunk.
  const galleryScroll = useRef(0)
  useEffect(() => {
    if (view !== 'gallery') return
    const onScroll = () => (galleryScroll.current = window.scrollY)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [view])
  const subPage = view === 'gallery' ? null : route
  useLayoutEffect(() => {
    window.scrollTo({ top: subPage ? 0 : galleryScroll.current })
  }, [subPage])

  // Esc goes back to the grid, closing the panel or leaving a sub-page.
  useEffect(() => {
    if (route.name === 'gallery') return
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (e.key === 'Escape' && !t?.closest('input, textarea'))
        navigate({ name: 'gallery' })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [route.name])

  return (
    // Icons whose edge would vanish on the dark theme get a hairline.
    <IconProvider surface={theme}>
      <Suspense
        fallback={
          <main className="min-h-screen" role="status" aria-label="Loading" />
        }
      >
        {view === 'icon' && selection ? (
          <IconDetail type={selection.type} id={selection.id} />
        ) : view === 'docs' ? (
          <Docs />
        ) : (
          <Gallery
            filter={filter}
            onFilter={setFilter}
            selection={wide ? selection : null}
            twoPanel={wide}
          />
        )}
      </Suspense>
    </IconProvider>
  )
}
