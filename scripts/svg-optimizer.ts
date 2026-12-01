import { optimize } from 'svgo'

export function optimizeSvg(svgContent: string, prefixName: string): string {
  const result = optimize(svgContent, {
    multipass: true,
    plugins: [
      {
        name: 'preset-default',
        params: {
          overrides: {
            cleanupIds: { minify: true },
            convertPathData: { makeArcs: false },
          },
        },
      },
      {
        name: 'prefixIds',
        params: { prefix: prefixName },
      },
      'removeDimensions',
      {
        name: 'addAttributesToSVGElement',
        params: {
          attributes: [{ width: '32' }, { height: '32' }],
        },
      },
      {
        name: 'sortAttrs',
        params: { xmlnsOrder: 'alphabetical' },
      },
    ],
  })
  return result.data
}
