function save(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Trigger a browser download of an SVG string as a file. */
export function downloadSvg(filename: string, svg: string) {
  save(filename, new Blob([svg], { type: 'image/svg+xml' }))
}

/**
 * Rasterise an SVG string to a square PNG (default 256×256, matching the CDN's
 * PNG size). `color` paints `currentColor` so mono exports aren't black-only.
 */
export async function downloadPng(
  filename: string,
  svg: string,
  size = 256,
  color = '#000',
) {
  const painted = svg.replace(/currentColor/g, color)
  const sized = painted
    .replace(/(<svg[^>]*?)\swidth="[^"]*"/, '$1')
    .replace(/(<svg[^>]*?)\sheight="[^"]*"/, '$1')
    .replace('<svg', `<svg width="${size}" height="${size}"`)
  const img = new Image()
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sized)}`
  await img.decode()
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  canvas.getContext('2d')!.drawImage(img, 0, 0, size, size)
  const blob = await new Promise<Blob | null>((r) =>
    canvas.toBlob(r, 'image/png'),
  )
  if (blob) save(filename, blob)
}
