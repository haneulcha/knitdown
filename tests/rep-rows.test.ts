import { describe, it, expect } from 'vitest'
import { parse } from '../src/parser/parser.js'
import { validateBlock } from '../src/validator/validate.js'
import type { Pattern } from '../src/domain/types.js'

const block = (src: string) => {
  const r = parse(src)
  if (!r.ok || r.value.kind !== 'block') return expect.unreachable(r.ok ? 'not a block' : r.error.message)
  return r.value as Pattern & { kind: 'block' }
}
const firstStitch = (row: Pattern) =>
  row.kind === 'row' && row.stitches[0]?.kind === 'repeat' && row.stitches[0].body[0]?.kind === 'stitch'
    ? row.stitches[0].body[0].value.kind
    : null

describe('rep rows', () => {
  const src = 'CO 4\nRow 1 (RS): k4\nRow 2 (WS): p4\nRows 3-6: rep rows 1-2'

  it('fills a range by cycling through earlier rows', () => {
    const b = block(src)
    expect(b.rows.map((r) => (r.kind === 'row' ? [r.rowNumber, r.side, firstStitch(r)] : null))).toEqual([
      [1, 'RS', 'knit'], [2, 'WS', 'purl'], [3, 'RS', 'knit'], [4, 'WS', 'purl'], [5, 'RS', 'knit'], [6, 'WS', 'purl'],
    ])
    expect(validateBlock(b).ok).toBe(true)
  })

  it('accepts the long form and a single row', () => {
    expect(block('CO 4\nRow 1 (RS): k4\nRow 2: repeat row 1').rows).toHaveLength(2)
  })

  it('rejects rows that do not exist yet and extra stitches after the reference', () => {
    expect(parse('CO 4\nRow 1 (RS): k4\nRow 2: rep rows 2-3').ok).toBe(false)
    expect(parse('CO 4\nRow 1 (RS): k4\nRow 2: rep row 1, k1').ok).toBe(false)
  })
})

describe('written output folds repeated row cycles', async () => {
  const { renderText } = await import('../src/renderer/text.js')
  const lines = (src: string, locale: 'ko' | 'en', style: 'short' | 'prose') => {
    const r = parse(src)
    if (!r.ok) return expect.unreachable(r.error.message)
    return renderText(r.value, locale, style).split('\n').slice(1)
  }
  const heel = 'CO 4\nRow 1 (RS): *sl1, k1* to end\nRow 2 (WS): sl1, p to end\nRows 3-8: rep rows 1-2\nRow 9 (RS): k4'

  it('writes a cycle of earlier rows as rep rows', () => {
    expect(lines(heel, 'en', 'short')).toEqual(['Row 1 (RS): *sl1, k1* x2', 'Row 2 (WS): sl1, p3', 'Rows 3-8: rep rows 1-2', 'Row 9 (RS): k4'])
    expect(lines(heel, 'ko', 'prose')[2]).toBe('3-8단: 1-2단을 반복합니다.')
    expect(lines(heel, 'en', 'prose')[2]).toBe('Rows 3-8: repeat rows 1-2.')
  })

  it('names rounds as rounds', () => {
    expect(lines('CO 4\nRnd 1: k4\nRnd 2: p4\nRnds 3-6: rep rnds 1-2', 'en', 'short')[2]).toBe('Rnds 3-6: rep rnds 1-2')
  })
})
