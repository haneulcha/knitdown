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
