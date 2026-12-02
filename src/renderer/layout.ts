import type { Pattern, RowSide, Stitch, StitchKind } from '../domain/types.js'
import { getSignature } from '../domain/signatures.js'
import { nextNeedle } from '../domain/needle.js'
import type { NeedleState } from '../domain/needle.js'

export type ChartCell = {
  readonly stitch: Stitch
  readonly color?: string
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
  ktbl: 'ptbl',
  ptbl: 'ktbl',
}

function asSeenFromRightSide(stitch: Stitch, side: RowSide): Stitch {
  const face = side === 'WS' ? WRONG_SIDE_APPEARANCE[stitch.kind] : undefined
  return face ? { kind: face } : stitch
}

export function cellSpan(stitch: Stitch): number {
  return stitch.kind === 'cable' ? stitch.count : 1
}

type Worked = { readonly stitch: Stitch; readonly color?: string }

function expand(pattern: Pattern): Worked[] {
  switch (pattern.kind) {
    case 'stitch':
      return [pattern.color ? { stitch: pattern.value, color: pattern.color } : { stitch: pattern.value }]
    case 'repeat':
      return Array.from({ length: pattern.times }, () => pattern.body.flatMap(expand)).flat()
    case 'row':
      return pattern.stitches.flatMap(expand)
    case 'block':
      return pattern.rows.flatMap(expand)
  }
}

// Charts show the fabric from the right side: right-side rows and rounds are worked right to
// left, wrong-side rows left to right. Rows share a left edge. Short rows sit where they are
// worked: stitches left behind by an earlier turn are skipped at the row's starting edge.
export function layoutChart(block: Pattern & { kind: 'block' }): ChartLayout {
  const cells: ChartCell[] = []
  let columns = block.castOn
  let needle: NeedleState = { available: block.castOn, behind: 0 }
  block.rows.forEach((row, rowIndex) => {
    if (row.kind !== 'row') return
    const stitches = expand(row)
    const width = stitches.reduce((n, w) => n + cellSpan(w.stitch), 0)
    const consumed = stitches.reduce((n, w) => n + getSignature(w.stitch).consumes, 0)
    const produced = stitches.reduce((n, w) => n + getSignature(w.stitch).produces, 0)
    const leftToRight = row.side === 'WS'
    // Right-to-left rows end on the left, so their unworked stitches lie to the left of them.
    const start = leftToRight ? needle.behind : Math.max(0, needle.available - consumed) + width
    columns = Math.max(columns, leftToRight ? start + width : start + needle.behind)
    let col = start
    for (const { stitch, color } of stitches) {
      const span = cellSpan(stitch)
      if (!leftToRight) col -= span
      const shown = asSeenFromRightSide(stitch, row.side)
      cells.push(color ? { stitch: shown, color, row: rowIndex, col, span } : { stitch: shown, row: rowIndex, col, span })
      if (leftToRight) col += span
    }
    needle = nextNeedle(needle, { consumed, produced, turned: Boolean(row.turn) })
  })
  return { columns, rows: block.rows.length, cells }
}
