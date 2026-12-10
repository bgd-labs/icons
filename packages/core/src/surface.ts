/** The background an icon sits on. Only `dark` changes how an icon is drawn. */
export type Surface = 'light' | 'dark'

const EDGE = 'rgb(255 255 255 / 0.3)'

/**
 * CSS `filter` for icons whose `darkEdge` is set, on a dark surface. It draws
 * a half-pixel hairline at 30% white that follows the logo's own outline, so
 * the shape stays readable without recolouring the art (ADR 0009).
 */
export const DARK_SURFACE_FILTER = [
  `drop-shadow(0.5px 0 0 ${EDGE})`,
  `drop-shadow(-0.5px 0 0 ${EDGE})`,
  `drop-shadow(0 0.5px 0 ${EDGE})`,
  `drop-shadow(0 -0.5px 0 ${EDGE})`,
].join(' ')
