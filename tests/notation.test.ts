import { describe, it, expect } from 'vitest'
import { parse } from '../src/parser/parser.js'
import { renderText } from '../src/renderer/text.js'

const line = (src: string, locale: 'ko' | 'en', style: 'short' | 'prose' = 'short') => {
  const r = parse(src)
  if (!r.ok) return expect.unreachable(r.error.message)
  return renderText(r.value, locale, style).split('\n')[1]
}

describe('written stitch counts', () => {
  it('writes a single countable stitch with its count', () => {
    expect(line('CO 18\nRnd 1: *k1, k2tog* to end', 'en')).toBe('Rnd 1: *k1, k2tog* x6')
    expect(line('CO 3\nRow 1 (RS): sl1, bo1, k1tbl', 'en')).toBe('Row 1 (RS): sl1, bo1, k1tbl')
  })

  it('writes a repeated non-countable stitch as a repeat, not a stitch count', () => {
    expect(line('CO 16\nRnd 1: *k2tog* to end', 'en')).toBe('Rnd 1: *k2tog* x8')
    expect(line('CO 16\nRnd 1: *k2tog* to end', 'ko')).toBe('Rnd 1: (오른코 줄이기) × 8회')
    expect(line('CO 16\nRnd 1: *k2tog* to end', 'ko', 'prose')).toBe('1단 (원형): 오른코 줄이기를 8번 반복합니다.')
  })

  it('keeps counted runs of countable stitches', () => {
    expect(line('CO 8\nRow 1 (RS): k2tbl, p6', 'en')).toBe('Row 1 (RS): k2tbl, p6')
  })
})
