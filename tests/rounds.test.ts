import { describe, it, expect } from 'vitest'
import { tokenize } from '../src/parser/lexer.js'
import { parse } from '../src/parser/parser.js'
import { validateBlock } from '../src/validator/validate.js'
import { layoutChart } from '../src/renderer/layout.js'
import { renderText } from '../src/renderer/text.js'
import type { Pattern } from '../src/domain/types.js'

const block = (src: string) => {
  const r = parse(src)
  if (!r.ok || r.value.kind !== 'block') return expect.unreachable(r.ok ? 'not a block' : r.error.message)
  return r.value as Pattern & { kind: 'block' }
}

describe('rounds (knitting in the round)', () => {
  it('lexes "Rnd N" as a round header', () => {
    const r = tokenize('Rnd 3: k2')
    expect(r.ok && r.value[0]).toEqual({ kind: 'ROW', number: 3, side: 'round' })
  })

  it('validates rounds like rows', () => {
    expect(validateBlock(block('CO 8\nRnd 1: *k2, p2* x2\nRnd 2: *k2, p2* x2')).ok).toBe(true)
  })

  it('charts every round from the right side, right to left, without flipping purls', () => {
    const cells = layoutChart(block('CO 2\nRnd 1: k1, p1\nRnd 2: k1, p1')).cells
    expect(cells.map((c) => [c.row, c.col, c.stitch.kind])).toEqual([
      [0, 1, 'knit'], [0, 0, 'purl'],
      [1, 1, 'knit'], [1, 0, 'purl'],
    ])
  })

  it('writes round headers in text output', () => {
    const b = block('CO 2\nRnd 1: k2')
    expect(renderText(b, 'en', 'short')).toContain('Rnd 1: k2')
    expect(renderText(b, 'en', 'prose')).toContain('Rnd 1: knit 2.')
    expect(renderText(b, 'ko', 'prose')).toContain('1단 (원형): 겉뜨기 2코를 뜹니다.')
  })
})
