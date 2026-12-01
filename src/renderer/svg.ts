import type { Pattern } from '../domain/types.js'
import { getSymbolSet } from './symbols/index.js'
import type { ChartStyle } from './symbols/index.js'
import { layoutChart } from './layout.js'

const CELL_SIZE = 16

export function renderSvg(pattern: Pattern, style: ChartStyle = 'standard'): string {
  if (pattern.kind !== 'block') {
    return '<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0"></svg>'
  }

  const symbols = getSymbolSet(style)
  const { columns, rows, cells } = layoutChart(pattern)
  const width = columns * CELL_SIZE
  const height = rows * CELL_SIZE

  // Row 1 sits at the bottom of the chart.
  const drawn = cells.map(({ stitch, row, col }) =>
    symbols[stitch.kind](stitch, col * CELL_SIZE, (rows - 1 - row) * CELL_SIZE, CELL_SIZE),
  )

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
    drawn.join('') +
    `</svg>`
  )
}
