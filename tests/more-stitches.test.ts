import { describe, it, expect } from 'vitest'
import { tokenize } from '../src/parser/lexer.js'
import { parse } from '../src/parser/parser.js'
import { validateBlock } from '../src/validator/validate.js'
import { renderText } from '../src/renderer/text.js'
import { renderSvg } from '../src/renderer/svg.js'
import type { Pattern } from '../src/domain/types.js'

const block = (src: string) => {
  const r = parse(src)
  if (!r.ok || r.value.kind !== 'block') return expect.unreachable(r.ok ? 'not a block' : r.error.message)
  return r.value as Pattern & { kind: 'block' }
}

describe('double decreases and twisted stitches', () => {
  it('lexes k3tog, sssk, s2kp and counted tbl stitches', () => {
    const r = tokenize('k3tog, sssk, s2kp, k1tbl, p2tbl')
    expect(r.ok && r.value.filter((t) => t.kind !== 'COMMA')).toEqual([
      { kind: 'FIXED_STITCH', stitch: 'k3tog' },
      { kind: 'FIXED_STITCH', stitch: 'sssk' },
      { kind: 'FIXED_STITCH', stitch: 's2kp' },
      { kind: 'STITCH', stitch: 'ktbl', count: 1 },
      { kind: 'STITCH', stitch: 'ptbl', count: 2 },
      { kind: 'EOF' },
    ])
  })

  it('counts double decreases as three stitches into one', () => {
    expect(validateBlock(block('CO 9\nRow 1 (RS): k3tog, sssk, s2kp\nRow 2 (WS): p3')).ok).toBe(true)
  })

  it('counts twisted stitches one to one', () => {
    expect(validateBlock(block('CO 3\nRow 1 (RS): k1tbl, p2tbl\nRow 2 (WS): p3')).ok).toBe(true)
  })

  it('names them in text', () => {
    const b = block('CO 11\nRow 1 (RS): k3tog, sssk, s2kp, k1tbl, p2tbl')
    expect(renderText(b, 'en', 'short')).toContain('k3tog, sssk, s2kp, k1tbl, p2tbl')
    expect(renderText(b, 'ko', 'prose')).toContain('오른코 3코 모아뜨기, 왼코 3코 모아뜨기, 중심 3코 모아뜨기, 겉 꼬아뜨기, 안 꼬아뜨기 2코')
  })

  it('draws them in every chart style', () => {
    const b = block('CO 11\nRow 1 (RS): k3tog, sssk, s2kp, k1tbl, p2tbl')
    for (const style of ['standard', 'jis', 'fabric'] as const) expect(renderSvg(b, style)).toMatch(/^<svg /)
  })
  it('shows a twisted stitch worked on the wrong side as its opposite face', async () => {
    const { layoutChart } = await import('../src/renderer/layout.js')
    const kinds = layoutChart(block('CO 2\nRow 1 (RS): k2\nRow 2 (WS): k1tbl, p1tbl')).cells.filter((c) => c.row === 1).map((c) => c.stitch.kind)
    expect(kinds).toEqual(['ptbl', 'ktbl'])
  })
})
