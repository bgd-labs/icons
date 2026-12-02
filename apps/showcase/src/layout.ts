/**
 * The sheet: every band of the page (header, toolbar, workspace, footer)
 * centres its content in one column. Horizontal rules run edge to edge while
 * the column's own left and right rules run top to bottom, so the interface
 * sits inside four lines. The vertical rules appear only once the viewport is
 * wider than the column; below that they'd sit on the screen edge.
 */
export const COLUMN = 'mx-auto w-full max-w-[1280px] min-[1282px]:border-x'

/** One horizontal inset for every band and panel, so text in the header,
 *  toolbar, grid caption, inspector and footer all hang off the same line. */
export const GUTTER = 'px-5 sm:px-8'

/* Chrome heights, desktop: header 64 + toolbar 52 + its two hairlines = 118.
   The sticky inspector and the main column's min-height are keyed to it
   (`lg:top-[118px]`, `100dvh-118px`); change them together. */
