import { describe, it, expect } from 'vitest'
import { parse } from '../src/parser/parser.js'
import { validateBlock } from '../src/validator/validate.js'
import type { Pattern } from '../src/domain/types.js'

const rows = (src: string) => {
  const r = parse(src)
  if (!r.ok || r.value.kind !== 'block') return expect.unreachable(r.ok ? 'not a block' : r.error.message)
  return r.value.rows.map((row) => (row.kind === 'row' ? [row.rowNumber, row.side] : null))
}

describe('row ranges', () => {
  it('expands a round range into one round each', () => {
    expect(rows('CO 4\nRnds 1-3: k4')).toEqual([[1, 'round'], [2, 'round'], [3, 'round']])
  })

  it('alternates sides across a flat range, odd rows on the right side', () => {
    expect(rows('CO 4\nRows 1-4: k4')).toEqual([[1, 'RS'], [2, 'WS'], [3, 'RS'], [4, 'WS']])
  })

  it('takes the side from the row number when a single row omits it', () => {
    expect(rows('CO 4\nRow 1 (RS): k4\nRow 2: p4')).toEqual([[1, 'RS'], [2, 'WS']])
  })

  it('rejects a side on a multi-row range and a backwards range', () => {
    expect(parse('CO 4\nRows 1-2 (RS): k4').ok).toBe(false)
    expect(parse('CO 4\nRows 3-1: k4').ok).toBe(false)
  })

  it('validates every expanded row', () => {
    const r = parse('CO 8\nRnds 1-12: *k2, p2* x2\nRnds 13-20: k8')
    expect(r.ok && validateBlock(r.value as Pattern & { kind: 'block' }).ok).toBe(true)
  })
})

describe('written output folds identical consecutive rows', async () => {
  const { renderText } = await import('../src/renderer/text.js')
  const text = (src: string, locale: 'ko' | 'en', style: 'short' | 'prose') => {
    const r = parse(src)
    if (!r.ok) return expect.unreachable(r.error.message)
    return renderText(r.value, locale, style).split('\n').slice(1)
  }

  it('folds rounds and alternating flat rows into ranges', () => {
    expect(text('CO 4\nRnds 1-3: k4\nRnd 4: p4', 'en', 'short')).toEqual(['Rnds 1-3: k4', 'Rnd 4: p4'])
    expect(text('CO 4\nRows 1-4: k4', 'en', 'short')).toEqual(['Rows 1-4: k4'])
    expect(text('CO 4\nRnds 1-3: k4', 'ko', 'prose')).toEqual(['1-3단 (원형): 겉뜨기 4코를 뜹니다.'])
  })

  it('keeps rows apart when folding would change their sides', () => {
    expect(text('CO 4\nRow 1 (WS): k4\nRow 2 (RS): k4', 'en', 'short')).toEqual(['Row 1 (WS): k4', 'Row 2 (RS): k4'])
  })
})
