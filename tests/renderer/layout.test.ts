import { describe, it, expect } from 'vitest'
import { parse } from '../../src/parser/parser.js'
import { layoutChart } from '../../src/renderer/layout.js'

const layout = (src: string) => {
  const r = parse(src)
  if (!r.ok || r.value.kind !== 'block') return expect.unreachable('parse failed')
  return layoutChart(r.value)
}
const rowCells = (src: string, row: number) =>
  layout(src).cells.filter((c) => c.row === row).sort((a, b) => a.col - b.col).map((c) => [c.col, c.stitch.kind])

describe('layoutChart', () => {
  it('reads right-side rows from right to left', () => {
    expect(rowCells('CO 3\nRow 1 (RS): k1, p1, yo, k2tog', 0)).toEqual([
      [0, 'k2tog'], [1, 'yarn-over'], [2, 'purl'], [3, 'knit'],
    ])
  })

  it('reads wrong-side rows left to right and shows how stitches look from the right side', () => {
    expect(rowCells('CO 4\nRow 1 (RS): k4\nRow 2 (WS): k1, p1, p2tog', 1)).toEqual([
      [0, 'purl'], [1, 'knit'], [2, 'k2tog'],
    ])
  })

  it('keeps stockinette blank on both sides', () => {
    expect(new Set(layout('CO 2\nRow 1 (RS): k2\nRow 2 (WS): p2').cells.map((c) => c.stitch.kind))).toEqual(new Set(['knit']))
  })

  it('gives a cable its full width when placed right to left', () => {
    expect(layout('CO 8\nRow 1 (RS): k2, C4F, k2').cells.map((c) => [c.col, c.span, c.stitch.kind])).toEqual([
      [7, 1, 'knit'], [6, 1, 'knit'], [2, 4, 'cable'], [1, 1, 'knit'], [0, 1, 'knit'],
    ])
  })

  it('sizes the grid to the widest row and the row count', () => {
    const l = layout('CO 2\nRow 1 (RS): k1, m1l, k1\nRow 2 (WS): p3')
    expect([l.columns, l.rows]).toEqual([3, 2])
  })
})
