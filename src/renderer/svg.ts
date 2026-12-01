import type { Pattern } from '../domain/types.js'
import { getSymbolSet } from './symbols/index.js'
import type { ChartStyle } from './symbols/index.js'
import { layoutChart } from './layout.js'
import { paletteOf } from '../domain/colors.js'

const CELL_SIZE = 16

export function renderSvg(pattern: Pattern, style: ChartStyle = 'standard'): string {
  if (pattern.kind !== 'block') {
    return '<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0"></svg>'
  }

  const symbols = getSymbolSet(style)
  const { columns, rows, cells } = layoutChart(pattern)
  const width = columns * CELL_SIZE
  const height = rows * CELL_SIZE

  const palette = paletteOf(pattern.metadata)
  // Row 1 sits at the bottom of the chart. A coloured cell is tinted over its symbol so the
  // symbol stays readable in every style.
  const drawn = cells.map(({ stitch, color, row, col, span }) => {
    const x = col * CELL_SIZE
    const y = (rows - 1 - row) * CELL_SIZE
    const symbol = symbols[stitch.kind](stitch, x, y, CELL_SIZE)
    const fill = color ? palette[color] : undefined
    return fill
      ? symbol + `<rect x="${x}" y="${y}" width="${span * CELL_SIZE}" height="${CELL_SIZE}" fill="${fill}" style="mix-blend-mode:multiply"/>`
      : symbol
  })

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
    drawn.join('') +
    `</svg>`
  )
}
