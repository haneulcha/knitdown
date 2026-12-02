import { describe, it, expect } from 'vitest'
import { tokenize } from '../src/parser/lexer.js'
import { parse } from '../src/parser/parser.js'
import { validateBlock } from '../src/validator/validate.js'
import { layoutChart } from '../src/renderer/layout.js'
import { renderText } from '../src/renderer/text.js'
import { nextNeedle } from '../src/domain/needle.js'
import type { Pattern } from '../src/domain/types.js'

const block = (src: string) => {
  const r = parse(src)
  if (!r.ok || r.value.kind !== 'block') return expect.unreachable(r.ok ? 'not a block' : r.error.message)
  return r.value as Pattern & { kind: 'block' }
}

const HEEL = 'CO 10\nRow 1 (RS): k6, w&t\nRow 2 (WS): p4, w&t\nRow 3 (RS): k8\nRow 4 (WS): p10'

describe('nextNeedle', () => {
  it('leaves the unworked stitches behind the next row after a turn', () => {
    expect(nextNeedle({ available: 10, behind: 0 }, { consumed: 6, produced: 6, turned: true })).toEqual({ available: 6, behind: 4 })
  })

  it('brings stitches that were behind back within reach', () => {
    expect(nextNeedle({ available: 6, behind: 4 }, { consumed: 4, produced: 4, turned: true })).toEqual({ available: 8, behind: 2 })
    expect(nextNeedle({ available: 8, behind: 2 }, { consumed: 8, produced: 8, turned: false })).toEqual({ available: 10, behind: 0 })
  })
})

describe('short rows', () => {
  it('lexes w&t and turn', () => {
    const r = tokenize('k2, w&t turn')
    expect(r.ok && r.value.filter((t) => t.kind === 'TURN')).toEqual([
      { kind: 'TURN', method: 'wrap' },
      { kind: 'TURN', method: 'plain' },
    ])
  })

  it('records the turn on the row and only allows it at the end', () => {
    const row = block(HEEL).rows[0]
    expect(row?.kind === 'row' && row.turn).toBe('wrap')
    expect(parse('CO 4\nRow 1 (RS): k2, w&t, k2').ok).toBe(false)
    expect(parse('CO 4\nRow 1 (RS): *k1, w&t* x2').ok).toBe(false)
  })

  it('validates a short-row sequence', () => {
    expect(validateBlock(block(HEEL)).ok).toBe(true)
  })

  it('rejects working past the turn on the way back', () => {
    const v = validateBlock(block('CO 10\nRow 1 (RS): k6, w&t\nRow 2 (WS): p7'))
    expect(!v.ok && v.error[0]).toMatchObject({ kind: 'insufficient-stitches', location: { row: 2, position: 7 } })
  })

  it('still requires a full row to work every reachable stitch', () => {
    const v = validateBlock(block('CO 10\nRow 1 (RS): k6, w&t\nRow 2 (WS): p4, w&t\nRow 3 (RS): k6'))
    expect(!v.ok && v.error[0]).toMatchObject({ kind: 'count-mismatch', row: 3 })
  })

  it('charts short rows in the columns they are worked', () => {
    const cols = (row: number) => layoutChart(block(HEEL)).cells.filter((c) => c.row === row).map((c) => c.col).sort((a, b) => a - b)
    expect(cols(0)).toEqual([4, 5, 6, 7, 8, 9])
    expect(cols(1)).toEqual([4, 5, 6, 7])
    expect(cols(2)).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
    expect(cols(3)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
  })

  it('writes the turn in text output', () => {
    const b = block(HEEL)
    expect(renderText(b, 'en', 'short')).toContain('Row 1 (RS): k6, w&t')
    expect(renderText(b, 'en', 'prose')).toContain('Row 1 (RS): knit 6. Wrap and turn.')
    expect(renderText(b, 'ko', 'prose')).toContain('1단 (겉면): 겉뜨기 6코를 뜹니다. 감아서 돌립니다 (w&t).')
  })
})
