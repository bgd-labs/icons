import { cloneElement, createElement, isValidElement } from 'react'
import type { CSSProperties, ReactElement, ReactNode } from 'react'

export interface FrameWrapperProps {
  /**
   * The frame artwork, drawn over the icon: usually an
   * `<svg viewBox="0 0 32 32">` ring that leaves the centre clear. It gets the
   * frame's pixel size unless it sets its own `width`, `height` or `size`.
   */
  frame: ReactNode
  size?: number | string
  children?: ReactNode
}

// The icon slot as a fraction of the frame size (26 of 32).
const SLOT_RATIO = 0.8125

// Both layers are flex boxes, so an inline child such as <Icon>'s span isn't
// set on the text baseline, where the line height would push it off centre.
const layerStyle: CSSProperties = {
  position: 'absolute',
  inset: 0,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
}

const slotStyle: CSSProperties = {
  width: `${SLOT_RATIO * 100}%`,
  height: `${SLOT_RATIO * 100}%`,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
}

type Sizable = ReactElement<{
  size?: number | string
  width?: number | string
  height?: number | string
}>

function hasSize(el: Sizable): boolean {
  const { size, width, height } = el.props
  return size != null || width != null || height != null
}

export function FrameWrapper({
  frame,
  size = 32,
  children,
}: FrameWrapperProps) {
  // Give both layers a concrete pixel size for a numeric frame size rather
  // than "100%": Safari mis-resolves a percentage-sized SVG here and renders it
  // larger than its box. A string frame size falls back to "100%".
  // Round the slot to a whole pixel: a fractional size (e.g. 56 * 0.8125 =
  // 45.5) makes Safari sub-pixel-clip a sliver off one edge.
  const outer: number | string = typeof size === 'number' ? size : '100%'
  const inner: number | string =
    typeof size === 'number' ? Math.floor(size * SLOT_RATIO) : '100%'

  const slotChild =
    isValidElement(children) &&
    (children.props as { size?: number | string }).size == null
      ? cloneElement(children as Sizable, { size: inner })
      : children
  const frameArt =
    isValidElement(frame) && !hasSize(frame as Sizable)
      ? cloneElement(frame as Sizable, { width: outer, height: outer })
      : frame

  return createElement(
    'div',
    { style: { position: 'relative', width: size, height: size } },
    createElement(
      'div',
      { style: layerStyle },
      createElement('div', { style: slotStyle }, slotChild),
    ),
    createElement('div', { style: layerStyle }, frameArt),
  )
}
