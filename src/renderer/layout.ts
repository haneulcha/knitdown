import type { Pattern, Stitch, StitchKind } from '../domain/types.js'

export type ChartCell = {
  readonly stitch: Stitch
  readonly row: number
  readonly col: number
  readonly span: number
}

export type ChartLayout = {
  readonly columns: number
  readonly rows: number
  readonly cells: readonly ChartCell[]
}

// A stitch worked on the wrong side shows its opposite face on the right side.
const WRONG_SIDE_APPEARANCE: Partial<Record<StitchKind, Exclude<StitchKind, 'cable'>>> = {
  knit: 'purl',
  purl: 'knit',
  k2tog: 'p2tog',
  p2tog: 'k2tog',
  ssk: 'ssp',
  ssp: 'ssk',
}

function asSeenFromRightSide(stitch: Stitch, side: 'RS' | 'WS'): Stitch {
  const face = side === 'WS' ? WRONG_SIDE_APPEARANCE[stitch.kind] : undefined
  return face ? { kind: face } : stitch
}

export function cellSpan(stitch: Stitch): number {
  return stitch.kind === 'cable' ? stitch.count : 1
}

function expand(pattern: Pattern): Stitch[] {
  switch (pattern.kind) {
    case 'stitch':
      return [pattern.value]
    case 'repeat':
      return Array.from({ length: pattern.times }, () => pattern.body.flatMap(expand)).flat()
    case 'row':
      return pattern.stitches.flatMap(expand)
    case 'block':
      return pattern.rows.flatMap(expand)
  }
}

// Charts show the fabric from the right side: right-side rows are worked right to left,
// wrong-side rows left to right. Rows share a left edge.
export function layoutChart(block: Pattern & { kind: 'block' }): ChartLayout {
  const cells: ChartCell[] = []
  let columns = block.castOn
  block.rows.forEach((row, rowIndex) => {
    if (row.kind !== 'row') return
    const stitches = expand(row)
    const width = stitches.reduce((n, s) => n + cellSpan(s), 0)
    columns = Math.max(columns, width)
    let col = row.side === 'RS' ? width : 0
    for (const stitch of stitches) {
      const span = cellSpan(stitch)
      if (row.side === 'RS') col -= span
      cells.push({ stitch: asSeenFromRightSide(stitch, row.side), row: rowIndex, col, span })
      if (row.side === 'WS') col += span
    }
  })
  return { columns, rows: block.rows.length, cells }
}
