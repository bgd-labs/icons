export type IconType = 'token' | 'chain' | 'brand'

export type IconVariant = 'full' | 'mono'

export interface IconMeta {
  /** Canonical asset id (the filesystem name, e.g. "bnb" for the "wbnb" alias). */
  id: string
  name: string
  type: IconType
  brandColor?: string
  placeholderColor?: string
  symbol?: string
  chainId?: number
  /**
   * The icon's outer edge disappears on a dark background. Renderers draw
   * `DARK_SURFACE_FILTER` around it there; the art itself is unchanged.
   */
  darkEdge?: true
}

export interface ResolveResult {
  id: string
  type: IconType
}
